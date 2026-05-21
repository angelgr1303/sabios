import { inject, Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';

@Injectable({ providedIn: 'root' })
export class UserGuard implements CanActivate {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  public canActivate(): boolean | UrlTree {
    return this.authStore.syncHasRole('ROLE_USER') || this.authStore.syncHasRole('ROLE_ADMIN')
      ? true
      : this.router.createUrlTree(['/auth/login']);
  }
}
