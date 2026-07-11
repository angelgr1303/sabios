import { Injectable, inject } from '@angular/core';
import { TranslocoService } from '@ngneat/transloco';

import { defer } from '@domain/function/promise.helper';
import { isTokenExpired } from '@domain/function/token.helper';

import { AuthStore } from '@domain/store/auth/auth.store';
import { LeagueStore } from '@domain/store/league.store';
import { MembershipStore } from '@domain/store/membership.store';
import { PredictionStore } from '@domain/store/prediction.store';
import { EntitlementStore } from '@domain/store/entitlement.store';
import { LeaderboardStore } from '@domain/store/leaderboard.store';
import { UserStore } from '@domain/store/user.store';
import { WalletStore } from '@domain/store/wallet.store';
import { PowerUpStore } from '@domain/store/powerup.store';

import { MeApi } from '@domain/service/api/me.api';
import { CoinApi } from '@domain/service/api/coin.api';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { PushNotificationsService } from '@domain/service/push/push-notifications.service';
import { ThemeService } from '@domain/service/theme/theme.service';
import { PlatformService } from '@domain/service/platform/platform.service';

/**
 * App-init service. Called from `APP_INITIALIZER` in `app.config.ts`.
 *
 * Boot is intentionally synchronous and instant — no IndexedDB reads.
 * Auth hydrates from localStorage (sync). Everything else loads from
 * the API after the app renders. This avoids the iOS PWA crash-recovery
 * issue where corrupted IndexedDB hangs the bootstrap forever.
 */
@Injectable({ providedIn: 'root' })
export class SabiosBootstrap {
  private readonly authStore = inject(AuthStore);
  private readonly meApi = inject(MeApi);
  private readonly coinApi = inject(CoinApi);
  private readonly tournamentApi = inject(TournamentApi);
  private readonly push = inject(PushNotificationsService);
  private readonly themeService = inject(ThemeService);
  private readonly transloco = inject(TranslocoService);
  private readonly platform = inject(PlatformService);

  private readonly userStore = inject(UserStore);
  private readonly leagueStore = inject(LeagueStore);
  private readonly membershipStore = inject(MembershipStore);
  private readonly predictionStore = inject(PredictionStore);
  private readonly entitlementStore = inject(EntitlementStore);
  private readonly leaderboardStore = inject(LeaderboardStore);
  private readonly walletStore = inject(WalletStore);
  private readonly powerUpStore = inject(PowerUpStore);

  private static readonly REFRESH_TIMEOUT_MS = 10000;

  /** Main entry point. */
  public async bootstrap(): Promise<void> {
    // Native: load the JWT from the Keychain/Keystore into memory BEFORE the
    // router evaluates guards (this runs inside an awaited APP_INITIALIZER). On
    // web this is a no-op — auth already restored synchronously from localStorage.
    if (this.platform.isNative) {
      await this.authStore.hydrateSecure();
    }

    this.themeService.getPreference();
    const savedLang = localStorage.getItem('__sabios_lang__');
    if (savedLang && ['es', 'en'].includes(savedLang)) {
      this.transloco.setActiveLang(savedLang);
    }

    const token = this.authStore.syncToken();
    const hasRefreshToken = !!this.authStore.syncRefreshToken();

    if (token && !isTokenExpired(token)) {
      this.finishBoot();
      defer(async () => await this.refreshSession());
    } else if (hasRefreshToken) {
      // Access token expired but refresh token available — try a silent
      // refresh before the router evaluates guards. The boot screen stays
      // visible during this attempt (max 10 s) so the user sees "Cargando…"
      // instead of a flash through the landing page.
      try {
        await Promise.race([
          this.refreshSession(),
          new Promise<void>((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), SabiosBootstrap.REFRESH_TIMEOUT_MS),
          ),
        ]);
      } catch {
        // Refresh failed or timed out. Keep the refresh token so the next
        // cold start can retry — only clear the expired access token.
        this.authStore.clearAccessToken();
        this.authStore.snapshot();
      }
      this.finishBoot();
    } else {
      this.finishBoot();
    }

    if (this.needsPublicReadModels(token)) {
      defer(async () => await this.refreshPublicReadModels());
    }
  }

  /**
   * The anonymous landing + auth screens never render tournament data, so
   * prefetching teams/players/matches (~65 KB, players alone is 55 KB) there
   * only steals bandwidth from the landing's LCP. Skip it for the public
   * shell; authenticated users and the SEO pages (/mundial/*) still get it.
   *
   * Rollback: unconditionally call refreshPublicReadModels() as before.
   */
  private needsPublicReadModels(token: string | null): boolean {
    if (token) return true;
    const path = window.location.pathname;
    return !(path === '/' || path === '/landing' || path.startsWith('/auth/'));
  }

  private bootFinished = false;

  private finishBoot(): void {
    if (this.bootFinished) return;
    this.bootFinished = true;
    const boot = document.getElementById('_boot');
    if (boot) boot.style.display = 'none';
  }

  /** Loads `me` and re-fetches anything that depends on the session. */
  private async refreshSession(): Promise<void> {
    try {
      await this.meApi.fetchMe();
      const user = this.meApi.syncMe();
      // Hydrate the SabiCoins balance app-wide on boot — otherwise the wallet
      // reads 0 until the user opens the Tienda, which made power-up actions
      // wrongly report "not enough coins".
      void this.coinApi.fetchWallet().catch(() => undefined);
      if (user?.pushNotificationsEnabled) {
        // Native checks OS permission inside activate(); web requires an
        // already-granted Notification permission (no prompt on boot).
        const webGranted = this.push.isSupported()
          && typeof Notification !== 'undefined'
          && Notification.permission === 'granted';
        if (this.platform.isNative || webGranted) {
          try { await this.push.activate(); } catch { /* swallow */ }
        }
      }
    } catch (error: unknown) {
      const status = (error as { status?: number } | null)?.status;
      if (status === 401 || status === 403) {
        // The JWT interceptor already tried a refresh and it failed too.
        // Clear the access token but keep the refresh token — if the
        // failure was transient (backend restart, network blip during
        // the refresh call), the next cold start can retry.
        this.authStore.clearAccessToken();
        this.authStore.snapshot();
      }
      // Network blips (status 0) or 5xx leave everything in place.
    }
  }

  /** Pulls the tournament + teams + players + matches in parallel. */
  private async refreshPublicReadModels(): Promise<void> {
    await Promise.allSettled([
      this.tournamentApi.fetchTournament(),
      this.tournamentApi.fetchTeams(),
      this.tournamentApi.fetchPlayers(),
      this.tournamentApi.fetchMatches(),
    ]);
  }

  /** Resets every per-user store. Called on logout. */
  public resetAllStores(): void {
    this.authStore.reset();
    this.authStore.snapshot();
    this.userStore.reset();
    this.leagueStore.reset();
    this.membershipStore.reset();
    this.predictionStore.reset();
    this.entitlementStore.reset();
    this.leaderboardStore.reset();
    this.walletStore.reset();
    this.walletStore.snapshot();
    this.powerUpStore.reset();
    // Public stores (tournament/teams/players/matches) are intentionally kept.

    // Los fetch van dejando snapshots serializados en localStorage (ligas,
    // predicciones, clasificaciones… del usuario saliente). Nunca se re-leen
    // (no hay restore()), pero son PII persistida en un dispositivo que puede
    // ser compartido — purgamos los namespaces por-usuario en el logout.
    const PER_USER_NAMESPACES = [
      '__sabios_users__', '__sabios_leagues__', '__sabios_memberships__',
      '__sabios_predictions__', '__sabios_entitlements__',
      '__sabios_leaderboard__',
    ];
    try {
      for (const ns of PER_USER_NAMESPACES) localStorage.removeItem(ns);
    } catch { /* storage puede no estar disponible — ignorar */ }
  }
}

/**
 * Legacy alias used by the existing `app.config.ts` (which registers
 * `Bootstrap` for `APP_INITIALIZER`). New code should import
 * {@link SabiosBootstrap}.
 *
 * @deprecated Use `SabiosBootstrap`.
 */
@Injectable({ providedIn: 'root' })
export class Bootstrap {
  private readonly sabios = inject(SabiosBootstrap);

  public bootstrap(): Promise<void> {
    return this.sabios.bootstrap();
  }

  public resetAllStores(): void {
    this.sabios.resetAllStores();
  }
}
