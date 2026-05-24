import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';
import { AuthApi } from '@domain/service/api/auth.api';

/**
 * Checks whether a JWT token is expired by decoding the payload.
 * Returns true if the token is absent, malformed, or has an `exp` in the past.
 */
function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

/**
 * Blocks routes that require an authenticated session.
 *
 * Reads `AuthStore.snapshotState()` synchronously (backed by `localStorage`)
 * so the guard can decide without an async wait. If the access token is
 * missing or expired, attempts a refresh; if that also fails, redirects to
 * `/landing`.
 */
export const authGuard: CanActivateFn = async () => {
  const authStore = inject(AuthStore);
  const authApi = inject(AuthApi);
  const router = inject(Router);

  const state = authStore.snapshotState();

  if (!state.token) {
    return router.createUrlTree(['/landing']);
  }

  // Token present but expired — try refresh before blocking.
  if (isTokenExpired(state.token)) {
    try {
      await authApi.refreshToken();
      return true;
    } catch {
      authStore.reset();
      authStore.snapshot();
      return router.createUrlTree(['/landing']);
    }
  }

  return true;
};
