import { Injectable, inject } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpErrorResponse } from '@angular/common/http';
import { from, Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

import { AuthStore } from '@domain/store/auth/auth.store';
import { AuthApi } from '@domain/service/api/auth.api';

/**
 * Automatically attaches `Authorization: Bearer <token>` to every request,
 * except `/auth/login`, `/auth/register`, `/auth/refresh`, and `/public/*`.
 *
 * On 401/403 with body containing `TOKEN_EXPIRED` (or the legacy `"Token
 * expired"`), attempts a refresh and retries the original request once.
 */
@Injectable({ providedIn: 'root' })
export class JwtInterceptor implements HttpInterceptor {
  private readonly authStore = inject(AuthStore);
  private readonly authApi = inject(AuthApi);

  public intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (this.isPublicEndpoint(request.url)) return next.handle(request);

    const token = this.authStore.syncToken();
    const authRequest = token ? this.addToken(request, token) : request;

    return next.handle(authRequest).pipe(
      catchError((error: HttpErrorResponse) => {
        if (this.isTokenExpired(error)) {
          return from(this.authApi.refreshToken()).pipe(
            switchMap((newToken) => next.handle(this.addToken(request, newToken))),
          );
        }
        return throwError(() => error);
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
