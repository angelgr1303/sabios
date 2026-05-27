import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';
import { isTokenExpired } from '@domain/function/token.helper';

/**
 * Root-route guard: redirects authenticated users to `/home`, anonymous ones
 * to `/landing`. Used as the `canActivate` for the empty path so the user
 * never lands on an empty placeholder route.
 */
export const redirectByAuthGuard: CanActivateFn = (): UrlTree => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const token = auth.syncToken();
  return token && !isTokenExpired(token)
    ? router.createUrlTree(['/home'])
    : router.createUrlTree(['/landing']);
};
