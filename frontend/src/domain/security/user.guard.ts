import { inject, Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';

import { AuthStore } from '@domain/store/auth/auth.store';
import { Localstorage } from '@domain/service/storage/localstorage';
import { PlatformService } from '@domain/service/platform/platform.service';
import { isTokenExpired } from '@domain/function/token.helper';
import { stashPendingInvite } from '@domain/function/pending-invite.helper';

@Injectable({ providedIn: 'root' })
export class UserGuard implements CanActivate {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly storage = inject(Localstorage);
  private readonly platform = inject(PlatformService);

  public canActivate(_route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    const token = this.authStore.syncToken();

    // No token or expired token — redirect to login. On native, the mobile
    // login screen (not the web one): deep links / push taps while logged out
    // must land on the app-native auth flow.
    const loginUrl = this.platform.isNative ? '/app-login' : '/auth/login';
    if (!token || isTokenExpired(token)) {
      this.rememberInvite(state.url);
      return this.router.createUrlTree([loginUrl]);
    }

    const hasRole = this.authStore.syncHasRole('ROLE_USER') || this.authStore.syncHasRole('ROLE_ADMIN');
    if (!hasRole) {
      this.rememberInvite(state.url);
      return this.router.createUrlTree([loginUrl]);
    }

    const user = this.authStore.syncUser();
    if (user && !user.emailVerified) {
      this.rememberInvite(state.url);
      return this.router.createUrlTree(['/auth/check-inbox'], {
        queryParams: { email: user.email },
      });
    }
    return true;
  }

  /**
   * If the blocked navigation was an invite link, remember the code so the user
   * lands on the prefilled join page once auth completes (resumed by HomePage).
   */
  private rememberInvite(url: string): void {
    if (url.split('?')[0] !== '/leagues/join') return;
    stashPendingInvite(this.storage, this.router.parseUrl(url).queryParams['code']);
  }
}
