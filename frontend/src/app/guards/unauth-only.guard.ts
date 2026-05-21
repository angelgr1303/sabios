import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';

/**
 * Keeps already-authenticated users from re-visiting `/auth/login` or
 * `/auth/register` — bounces them back to `/home`.
 *
 * TODO(merge): The sibling domain agent ships `unauthGuard` from
 * `domain/security/`. We use this thin wrapper meanwhile.
 */
export const unauthOnlyGuard: CanActivateFn = (): boolean | UrlTree => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  return auth.syncToken() ? router.createUrlTree(['/home']) : true;
};
