import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';
import { isTokenExpired } from '@domain/function/token.helper';

/**
 * Root-route guard: redirects authenticated users to `/home`; anonymous users
 * are allowed through so the landing component renders directly at `/`.
 */
export const redirectByAuthGuard: CanActivateFn = (): true | UrlTree => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const token = auth.syncToken();
  return token && !isTokenExpired(token)
    ? router.createUrlTree(['/home'])
    : true;
};
