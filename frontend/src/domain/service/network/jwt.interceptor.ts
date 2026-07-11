import { Injectable, inject } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, from, Observable, throwError } from 'rxjs';
import { catchError, filter, switchMap, take } from 'rxjs/operators';

import { AuthStore } from '@domain/store/auth/auth.store';
import { AuthApi } from '@domain/service/api/auth.api';

/**
 * Automatically attaches `Authorization: Bearer <token>` to every request,
 * except `/auth/login`, `/auth/register`, `/auth/refresh`, and `/public/*`.
 *
 * On 401/403 with body containing `TOKEN_EXPIRED` (or the legacy `"Token
 * expired"`), attempts a refresh and retries the original request once.
 *
 * Uses a mutex pattern: concurrent 401s are queued while the first one
 * performs the refresh, then all queued requests are replayed with the new
 * token.
 */
@Injectable({ providedIn: 'root' })
export class JwtInterceptor implements HttpInterceptor {
  private readonly authStore = inject(AuthStore);
  private readonly authApi = inject(AuthApi);

  private refreshing = false;
  /**
   * Outcome of the in-flight refresh. `null` while pending; on completion
   * carries either the new token or the refresh error, so queued requests
   * NEVER hang: they either replay with the token or fail with the error.
   */
  private refreshSubject = new BehaviorSubject<{ token: string } | { error: unknown } | null>(null);

  public intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (this.isPublicEndpoint(request.url)) return next.handle(request);

    const token = this.authStore.syncToken();
    const authRequest = token ? this.addToken(request, token) : request;

    return next.handle(authRequest).pipe(
      catchError((error: HttpErrorResponse) => {
        if (this.isTokenExpired(error)) {
          return this.handleTokenRefresh(request, next);
        }
        return throwError(() => error);
      }),
    );
  }

  private handleTokenRefresh(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (this.refreshing) {
      // A refresh is already in progress — wait for its outcome and either
      // replay with the fresh token or propagate the refresh failure.
      return this.refreshSubject.pipe(
        filter((outcome): outcome is { token: string } | { error: unknown } => outcome !== null),
        take(1),
        switchMap((outcome) =>
          'token' in outcome
            ? next.handle(this.addToken(request, outcome.token))
            : throwError(() => outcome.error),
        ),
      );
    }

    // First 401 — start the refresh.
    this.refreshing = true;
    this.refreshSubject.next(null);

    return from(this.authApi.refreshToken()).pipe(
      switchMap((newToken) => {
        this.refreshing = false;
        this.refreshSubject.next({ token: newToken });
        return next.handle(this.addToken(request, newToken));
      }),
      catchError((refreshError) => {
        this.refreshing = false;
        this.refreshSubject.next({ error: refreshError });
        return throwError(() => refreshError);
      }),
    );
  }

  /** No bearer header on auth bootstrap calls or the unauthenticated public surface. */
  private isPublicEndpoint(url: string): boolean {
    return (
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/public/')
    );
  }

  private addToken(request: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  private isTokenExpired(error: HttpErrorResponse): boolean {
    if (error.status !== 401 && error.status !== 403) return false;
    const message = JSON.stringify(error.error ?? {});
    return message.includes('TOKEN_EXPIRED') || message.includes('Token expired');
  }
}
