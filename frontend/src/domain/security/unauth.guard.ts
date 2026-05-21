import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';

/**
 * The mirror of {@link authGuard}: keeps already-authenticated users away
 * from `/landing` and `/auth/*` and redirects them to `/home`.
 */
export const unauthGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  const state = authStore.snapshotState();
  if (state.token) return router.createUrlTree(['/home']);
  return true;
};
