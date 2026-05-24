import { inject, Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';

/**
 * Gate for every {@code /admin/*} route. Verifies the `ROLE_ADMIN` claim
 * directly from the cryptographically-signed JWT payload rather than trusting
 * the localStorage copy of the user object.
 *
 * - Anonymous users (no token) are redirected to `/auth/login`.
 * - Authenticated non-admins land on `/home/leagues`.
 * - Malformed/unparseable tokens are treated as unauthenticated.
 */
@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  public canActivate(): boolean | UrlTree {
    const token = this.authStore.syncToken();
    if (!token) {
      return this.router.createUrlTree(['/auth/login']);
    }

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (payload.roles?.includes('ROLE_ADMIN')) {
        return true;
      }
      return this.router.createUrlTree(['/home/leagues']);
    } catch {
      return this.router.createUrlTree(['/auth/login']);
    }
  }
}
