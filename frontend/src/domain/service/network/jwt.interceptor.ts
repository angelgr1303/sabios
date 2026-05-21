import { Injectable, inject } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpErrorResponse } from '@angular/common/http';
import { from, Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

import { AuthStore } from '@domain/store/auth/auth.store';
import { AuthApi } from '@domain/service/api/auth.api';

/**
 * Automatically attaches `Authorization: Bearer <token>` to every request,
 * except `/login` and `/auth/refresh`.
 *
 * On 401/403 with `"Token expired"`, attempts a refresh and retries the
 * original request once.
 */
@Injectable({ providedIn: 'root' })
export class JwtInterceptor implements HttpInterceptor {
  private readonly authStore = inject(AuthStore);
  private readonly authApi = inject(AuthApi);

  public intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (this.isAuthEndpoint(request.url)) return next.handle(request);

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

  private isAuthEndpoint(url: string): boolean {
    return url.includes('/login') || url.includes('/auth/refresh');
  }

  private addToken(request: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
    return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  private isTokenExpired(error: HttpErrorResponse): boolean {
    if (error.status !== 401 && error.status !== 403) return false;
    const message = JSON.stringify(error.error ?? {});
    return message.includes('Token expired');
  }
}
