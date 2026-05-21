import { inject, Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';

/**
 * Gate for every {@code /admin/*} route. Reads the role list synchronously
 * from {@link AuthStore} — anonymous callers get bounced to {@code /auth/login}
 * (because they need to authenticate before we can know their role); authed
 * non-admins land on {@code /home/leagues} so they don't see a 401 alert from
 * the admin API endpoints.
 */
@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  public canActivate(): boolean | UrlTree {
    if (this.authStore.syncHasRole('ROLE_ADMIN')) return true;
    const isAuthed = !!this.authStore.syncToken() && !!this.authStore.syncUser();
    return this.router.createUrlTree([isAuthed ? '/home/leagues' : '/auth/login']);
  }
}
