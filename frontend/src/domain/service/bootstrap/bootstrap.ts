import { Injectable, inject } from '@angular/core';

import { defer } from '@domain/function/promise.helper';
import { Localstorage } from '@domain/service/storage/localstorage';
import { StorageService } from '@domain/service/storage/storage.service';

import { AuthStore } from '@domain/store/auth/auth.store';
import { LeagueStore } from '@domain/store/league.store';
import { MembershipStore } from '@domain/store/membership.store';
import { TournamentStore } from '@domain/store/tournament.store';
import { TeamStore } from '@domain/store/team.store';
import { PlayerStore } from '@domain/store/player.store';
import { MatchStore } from '@domain/store/match.store';
import { PredictionStore } from '@domain/store/prediction.store';
import { EntitlementStore } from '@domain/store/entitlement.store';
import { LeaderboardStore } from '@domain/store/leaderboard.store';
import { UserStore } from '@domain/store/user.store';

import { AuthApi } from '@domain/service/api/auth.api';
import { MeApi } from '@domain/service/api/me.api';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { PushNotificationsService } from '@domain/service/push/push-notifications.service';
import { ThemeService } from '@domain/service/theme/theme.service';

/**
 * App-init service. Called from `APP_INITIALIZER` in `app.config.ts`.
 *
 * Responsibilities:
 *  1. Initialize the async storage engine (IndexedDB).
 *  2. The auth store hydrates synchronously from `localStorage` in its
 *     constructor — nothing else to do for tokens here.
 *  3. If authenticated, fetch the current user; on failure, log out.
 *  4. Fetch the public tournament read models (tournament + teams + players
 *     + matches) in parallel. Failures are swallowed so the app boots even
 *     when the backend is down.
 *  5. Rehydrate the per-aggregate stores from IndexedDB in parallel.
 */
@Injectable({ providedIn: 'root' })
export class SabiosBootstrap {
  private readonly storage = inject(Localstorage);
  private readonly storageService = inject(StorageService);
  private readonly authStore = inject(AuthStore);
  private readonly authApi = inject(AuthApi);
  private readonly meApi = inject(MeApi);
  private readonly tournamentApi = inject(TournamentApi);
  private readonly push = inject(PushNotificationsService);
  private readonly themeService = inject(ThemeService);

  // Stores held only for reset() / restore() — wiring all of them here is
  // the price of being the single bootstrap entry point.
  private readonly userStore = inject(UserStore);
  private readonly leagueStore = inject(LeagueStore);
  private readonly membershipStore = inject(MembershipStore);
  private readonly tournamentStore = inject(TournamentStore);
  private readonly teamStore = inject(TeamStore);
  private readonly playerStore = inject(PlayerStore);
  private readonly matchStore = inject(MatchStore);
  private readonly predictionStore = inject(PredictionStore);
  private readonly entitlementStore = inject(EntitlementStore);
  private readonly leaderboardStore = inject(LeaderboardStore);

  /** Main entry point. */
  public async bootstrap(): Promise<void> {
    const diag = (msg: string) => {
      if (typeof (window as any).__bootDiag === 'function') (window as any).__bootDiag(msg);
    };

    // Hard escape hatch: if bootstrap takes >5s, force-hide the boot screen
    // and let the app render with empty stores. This runs OUTSIDE the Promise
    // chain — even if Promises are broken, raw setTimeout + DOM works.
    const escapeTimer = setTimeout(() => {
      diag('timeout — forzando arranque');
      this.finishBoot();
    }, 5000);

    diag('tema...');
    this.themeService.getPreference();

    diag('storage...');
    try {
      diag('indexedDB init...');
      await this.storage.init();
      diag('storageService init...');
      await this.storageService.init();
      diag('restaurando stores...');
      await Promise.all([
        this.userStore.restore(),
        this.leagueStore.restore(),
        this.membershipStore.restore(),
        this.tournamentStore.restore(),
        this.teamStore.restore(),
        this.playerStore.restore(),
        this.matchStore.restore(),
        this.predictionStore.restore(),
        this.entitlementStore.restore(),
        this.leaderboardStore.restore(),
      ]);
      diag('storage OK');
    } catch {
      diag('storage error — continuando');
      // eslint-disable-next-line no-console
      console.warn('[bootstrap] storage init failed — continuing with empty state');
    }

    clearTimeout(escapeTimer);
    this.finishBoot();

    if (this.authStore.syncToken()) {
      defer(async () => await this.refreshSession());
    }

    // Public, read-only data — fire and forget.
    defer(async () => await this.refreshPublicReadModels());
  }

  private bootFinished = false;

  private finishBoot(): void {
    if (this.bootFinished) return;
    this.bootFinished = true;
    const boot = document.getElementById('_boot');
    if (boot) boot.style.display = 'none';
    if (typeof (window as any).__bootOk === 'function') (window as any).__bootOk();
  }

  /** Loads `me` and re-fetches anything that depends on the session. */
  private async refreshSession(): Promise<void> {
    try {
      await this.meApi.fetchMe();
      const user = this.meApi.syncMe();
      // If the user has push enabled and browser permission is already
      // granted, re-subscribe to keep the subscription fresh. This covers
      // the case where the browser rotated encryption keys since the last
      // session. Does NOT trigger the browser permission prompt.
      if (user?.pushNotificationsEnabled && this.push.isSupported()
          && Notification.permission === 'granted') {
        try { await this.push.activate(); } catch { /* swallow */ }
      }
    } catch (error: unknown) {
      // Only nuke the session on a REAL auth failure (401/403). Network
      // blips (status 0) or transient backend hiccups (5xx) leave the
      // cached tokens in place — the next API call will retry naturally.
      // Otherwise a backend restart while the user is offline-resuming
      // logs them out, which was happening on prod.
      const status = (error as { status?: number } | null)?.status;
      if (status === 401 || status === 403) {
        this.authStore.reset();
        this.authStore.snapshot();
      }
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
    // Public stores (tournament/teams/players/matches) are intentionally kept.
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
