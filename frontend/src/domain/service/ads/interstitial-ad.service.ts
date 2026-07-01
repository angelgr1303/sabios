import { Injectable, inject } from '@angular/core';
import { combineLatest } from 'rxjs';

import { League, isPro as leagueIsPro } from '@domain/model/league.model';
import { LeagueApi } from '@domain/service/api/league.api';
import { PlatformService } from '@domain/service/platform/platform.service';
import { AdMobService } from '@domain/service/ads/admob.service';

/**
 * Fires the occasional full-screen interstitial for FREE-tier users — kept
 * deliberately subtle so it never saturates the user:
 *   • only native + AdMob available,
 *   • only "free-only" users (same rule as the banner: at least one league,
 *     none of them paid — a PRO/PLATINUM member never sees it),
 *   • only every {@link SHOW_EVERY_NTH} eligible trigger (natural break points,
 *     e.g. leaving a match), AND
 *   • on top of AdMobService's own time throttle between interstitials.
 *
 * Callers just fire {@link maybeShow} at natural break points; all the "should
 * we actually show one" policy lives here.
 */
@Injectable({ providedIn: 'root' })
export class InterstitialAdService {
  private readonly leagueApi = inject(LeagueApi);
  private readonly platform = inject(PlatformService);
  private readonly adMob = inject(AdMobService);

  /** Show at most one interstitial per this many eligible triggers. */
  private static readonly SHOW_EVERY_NTH = 3;

  private freeOnly = false;
  private leaguesLoaded = false;
  private triggerCount = 0;

  constructor() {
    // Mirror the banner's free-only rule so the two ad surfaces agree. An empty
    // list never counts as free-only (avoids the fetchAll reset() flicker).
    combineLatest([this.leagueApi.all$(), this.leagueApi.loaded$()]).subscribe(
      ([leagues, loaded]: [League[], boolean]) => {
        this.leaguesLoaded = loaded;
        this.freeOnly = leagues.length > 0 && !leagues.some((l) => leagueIsPro(l));
      },
    );
  }

  /**
   * Consider showing an interstitial at a natural break point. Cheap + safe to
   * call often — it self-gates on eligibility, the Nth-trigger cadence and the
   * SDK time throttle, and swallows all errors (an ad must never break a flow).
   */
  public maybeShow(): void {
    if (!this.leaguesLoaded || !this.freeOnly) return;
    if (!this.platform.isNative || !this.adMob.isAvailable()) return;
    this.triggerCount += 1;
    if (this.triggerCount % InterstitialAdService.SHOW_EVERY_NTH !== 0) return;
    void this.adMob.showInterstitial();
  }
}
