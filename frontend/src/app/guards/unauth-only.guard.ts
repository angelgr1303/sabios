import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';
import { isTokenExpired } from '@domain/function/token.helper';

/**
 * Keeps already-authenticated users from re-visiting `/auth/login` or
 * `/auth/register` — bounces them back to `/home`.
 */
export const unauthOnlyGuard: CanActivateFn = (): boolean | UrlTree => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const token = auth.syncToken();
  return token && !isTokenExpired(token) ? router.createUrlTree(['/home']) : true;
};
