import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';
import { isTokenExpired } from '@domain/function/token.helper';
import { PlatformService } from '@domain/service/platform/platform.service';

const ONBOARDED_KEY = '__sabios_onboarded__';

/**
 * Root-route guard.
 *  - Authenticated → `/home`.
 *  - Anonymous on the web → allowed through (the landing renders at `/`).
 *  - Anonymous on the native app → the marketing landing is skipped: first run
 *    shows the onboarding carousel, afterwards the mobile login.
 */
export const redirectByAuthGuard: CanActivateFn = (): true | UrlTree => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const platform = inject(PlatformService);
  const token = auth.syncToken();

  if (token && !isTokenExpired(token)) {
    return router.createUrlTree(['/home']);
  }

  if (platform.isNative) {
    const onboarded = (() => {
      try { return localStorage.getItem(ONBOARDED_KEY) === '1'; } catch { return false; }
    })();
    return router.createUrlTree([onboarded ? '/app-login' : '/onboarding']);
  }

  return true;
};
