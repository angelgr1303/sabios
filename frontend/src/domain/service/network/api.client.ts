import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { RouteGenerator } from './route-generator.service';
import { AuthStore } from '@domain/store/auth/auth.store';
import { Alert } from '@domain/ionic/alert.ionic';
import { defer } from '@domain/function/promise.helper';
import { isHttpBusErrorResponse } from '@domain/function/bus.helper';

/**
 * Central HTTP abstraction. Every API service in `domain/service/api/` must
 * go through this class — components must never use `HttpClient` directly.
 *
 * Features:
 *  - Auto GET request de-dup (cache auto-clears ~300ms).
 *  - POST error handling via Ionic Alert (skips 409 Conflict).
 *  - URL generation via `RouteGenerator` (versioned + role-based prefix).
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly router = inject(RouteGenerator);
  private readonly authStore = inject(AuthStore);
  private readonly alert = inject(Alert);

  private readonly getCache = new Map<string, Promise<unknown>>();

  constructor() {
    // Auto-clear the GET cache every 300ms. Sub-300ms duplicate requests
    // are de-duplicated; anything slower hits the network again.
    setInterval(() => this.getCache.clear(), 300);
  }

  public async get<T>(routeName: string, params?: Record<string, unknown>, options?: Record<string, unknown>): Promise<T> {
    const user = this.authStore.syncMe();
    const url = this.router.generate(routeName, params, 'v1', user);

    const cached = this.getCache.get(url);
    if (cached) return cached as Promise<T>;

    const request = firstValueFrom(this.http.get<T>(url, options));
    this.getCache.set(url, request);

    try {
      return await request;
    } catch (err) {
      this.getCache.delete(url);
      throw err;
    }
  }

  public async post<T>(routeName: string, body?: unknown, params?: Record<string, unknown>): Promise<T> {
    const user = this.authStore.syncMe();
    const url = this.router.generate(routeName, params, 'v1', user);

    return firstValueFrom(
      this.http.post<T>(url, body).pipe(
        catchError((error: HttpErrorResponse) => {
          defer(async () => await this.showErrorModal(error));
          return throwError(() => error);
        }),
      ),
    );
  }

  public async put<T>(routeName: string, body?: unknown, params?: Record<string, unknown>): Promise<T> {
    const user = this.authStore.syncMe();
    const url = this.router.generate(routeName, params, 'v1', user);

    return firstValueFrom(
      this.http.put<T>(url, body).pipe(
        catchError((error: HttpErrorResponse) => {
          defer(async () => await this.showErrorModal(error));
          return throwError(() => error);
        }),
      ),
    );
  }

  public async delete<T>(routeName: string, params?: Record<string, unknown>): Promise<T> {
    const user = this.authStore.syncMe();
    const url = this.router.generate(routeName, params, 'v1', user);

    return firstValueFrom(
      this.http.delete<T>(url).pipe(
        catchError((error: HttpErrorResponse) => {
          defer(async () => await this.showErrorModal(error));
          return throwError(() => error);
        }),
      ),
    );
  }

  private async showErrorModal(error: HttpErrorResponse): Promise<void> {
    // 409 Conflict errors are expected business outcomes — let the caller handle them.
    if (error.status === 409) return;
    // 401/403 Unauthorized → callers (login/register/refresh) already render a
    // tailored alert; suppress the generic one to avoid the duplicate modal.
    if (error.status === 401 || error.status === 403) return;
    // Auth endpoints render their own friendly error UI; never show the
    // generic modal on top.
    const url = (error.url || '').toLowerCase();
    if (url.includes('/api/v1/auth/')) return;

    const messages = isHttpBusErrorResponse(error)
      ? error.error.errors.map((e: { message: string }) => e.message)
      : [(error as HttpErrorResponse).message || 'Unexpected error'];

    await this.alert.show({
      header: 'Error',
      // Use plain text + line breaks; Ionic alerts escape HTML by default,
      // so any "<br/>" would render literally.
      message: messages.join('\n\n'),
      buttons: ['OK'],
      cssClass: 'sabios-alert-preline',
    });
  }
}
