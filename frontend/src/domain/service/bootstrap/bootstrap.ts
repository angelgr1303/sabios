import { Injectable, inject } from '@angular/core';

import { defer } from '@domain/function/promise.helper';
import { isTokenExpired } from '@domain/function/token.helper';

import { AuthStore } from '@domain/store/auth/auth.store';
import { LeagueStore } from '@domain/store/league.store';
import { MembershipStore } from '@domain/store/membership.store';
import { PredictionStore } from '@domain/store/prediction.store';
import { EntitlementStore } from '@domain/store/entitlement.store';
import { LeaderboardStore } from '@domain/store/leaderboard.store';
import { UserStore } from '@domain/store/user.store';

import { MeApi } from '@domain/service/api/me.api';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { PushNotificationsService } from '@domain/service/push/push-notifications.service';
import { ThemeService } from '@domain/service/theme/theme.service';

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
  private readonly tournamentApi = inject(TournamentApi);
  private readonly push = inject(PushNotificationsService);
  private readonly themeService = inject(ThemeService);

  private readonly userStore = inject(UserStore);
  private readonly leagueStore = inject(LeagueStore);
  private readonly membershipStore = inject(MembershipStore);
  private readonly predictionStore = inject(PredictionStore);
  private readonly entitlementStore = inject(EntitlementStore);
  private readonly leaderboardStore = inject(LeaderboardStore);

  private static readonly REFRESH_TIMEOUT_MS = 4000;

  /** Main entry point. */
  public async bootstrap(): Promise<void> {
    this.themeService.getPreference();

    const token = this.authStore.syncToken();
    const hasRefreshToken = !!this.authStore.syncRefreshToken();

    if (token && !isTokenExpired(token)) {
      this.finishBoot();
      defer(async () => await this.refreshSession());
    } else if (hasRefreshToken) {
      // Access token expired but refresh token available — try a silent
      // refresh before the router evaluates guards. The boot screen stays
      // visible during this attempt (max 4 s) so the user sees "Cargando…"
      // instead of a flash through the landing page.
      try {
        await Promise.race([
          this.refreshSession(),
          new Promise<void>((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), SabiosBootstrap.REFRESH_TIMEOUT_MS),
          ),
        ]);
      } catch {
        // Refresh failed or timed out — clear stale tokens so guards
        // route cleanly to /landing instead of looping.
        this.authStore.reset();
        this.authStore.snapshot();
      }
      this.finishBoot();
    } else {
      this.finishBoot();
    }

    defer(async () => await this.refreshPublicReadModels());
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
