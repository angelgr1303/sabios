import { inject, Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';

@Injectable({ providedIn: 'root' })
export class UserGuard implements CanActivate {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  public canActivate(): boolean | UrlTree {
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
