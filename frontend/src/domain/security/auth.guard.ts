import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';

/**
 * Blocks routes that require an authenticated session.
 *
 * Reads `AuthStore.snapshotState()` synchronously (backed by `localStorage`)
 * so the guard can decide without an async wait. If the access token is
 * missing, redirects to `/landing`.
 */
export const authGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  const state = authStore.snapshotState();
  if (state.token) return true;
  return router.createUrlTree(['/landing']);
};
