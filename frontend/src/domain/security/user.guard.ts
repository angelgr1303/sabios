import { inject, Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';

/**
 * Checks whether a JWT token is expired by decoding the payload.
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

@Injectable({ providedIn: 'root' })
export class UserGuard implements CanActivate {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  public canActivate(): boolean | UrlTree {
    const token = this.authStore.syncToken();

    // No token or expired token — redirect to login.
    if (!token || isTokenExpired(token)) {
      return this.router.createUrlTree(['/auth/login']);
    }

    const hasRole = this.authStore.syncHasRole('ROLE_USER') || this.authStore.syncHasRole('ROLE_ADMIN');
    if (!hasRole) {
      return this.router.createUrlTree(['/auth/login']);
    }

    const user = this.authStore.syncUser();
    if (user && !user.emailVerified) {
      return this.router.createUrlTree(['/auth/check-inbox'], {
        queryParams: { email: user.email },
      });
    }
    return true;
  }
}
