import { Injectable, inject } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdOptions,
  BannerAdPosition,
  BannerAdSize,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';

import { PlatformService } from '@domain/service/platform/platform.service';
import { environment } from '@env/environment';

/**
 * Native AdMob ads (banner + interstitial + rewarded → SabiCoins).
 *
 * NATIVE ONLY: the web build keeps AdSense (see {@link AdBannerComponent}). On
 * the web shell every method is a safe no-op because {@link isAvailable} returns
 * false (the Capacitor plugin isn't present and `isNative` is false).
 *
 * Everything is gated by {@link isAvailable} (`platform.isNative` +
 * `environment.adsEnabled`) and wrapped in try/catch — an ad must never throw
 * into a UI handler or crash the app. Initialization is idempotent and shared
 * across all three formats. The unit ids come from `environment.admob.*`
 * (Google's official TEST ids in dev, real ids in prod).
 */
@Injectable({ providedIn: 'root' })
export class AdMobService {
  private readonly platform = inject(PlatformService);

  /** Shared, deduplicated initialization promise (idempotent). */
  private initPromise: Promise<boolean> | null = null;
  /** Whether the native banner is currently displayed (guards duplicate calls). */
  private bannerShown = false;
  /** The DESIRED banner state — decouples intent from the async show/hide so a
   *  hide requested mid-show (or vice-versa) always wins. Prevents the "banner
   *  stuck on for paying users" race (show() is slow: AdMob init + load). */
  private wantBanner = false;
  /** Wall-clock of the last interstitial shown — throttles to one / few minutes. */
  private lastInterstitialAt = 0;

  /** Minimum gap between interstitials (ms). Keeps ads from spamming the user. */
  private static readonly INTERSTITIAL_MIN_INTERVAL_MS = 5 * 60_000;

  /** Whether native ads can be used right now (per-platform flag: each
   *  platform flips only when its binary ships the real AdMob App ID). */
  public isAvailable(): boolean {
    if (!this.platform.isNative) return false;
    return this.platform.isIOS ? environment.adsEnabledIos : environment.adsEnabledAndroid;
  }

  /**
   * Initializes the AdMob SDK once. Idempotent — concurrent and repeat callers
   * share the same in-flight promise, so the SDK boots exactly once. Best-effort
   * App Tracking Transparency + UMP consent are requested but never block ads.
   * Resolves `false` (and lets a later call retry) when init fails.
   */
  public async initialize(): Promise<boolean> {
    if (!this.isAvailable()) return false;
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.doInitialize();
    return this.initPromise;
  }

  private async doInitialize(): Promise<boolean> {
    try {
      await AdMob.initialize();
      // Best-effort: iOS App Tracking Transparency prompt (deprecated but cheap).
      try {
        await AdMob.requestTrackingAuthorization();
      } catch {
        /* tracking prompt unavailable — ignore. */
      }
      // Best-effort: UMP (GDPR) consent form when one is required + available.
      try {
        const consent = await AdMob.requestConsentInfo();
        if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
          await AdMob.showConsentForm();
        }
      } catch {
        /* consent flow unavailable — ignore. */
      }
      return true;
    } catch {
      // Allow a later call to retry a failed boot.
      this.initPromise = null;
      return false;
    }
  }

  // ── Banner ───────────────────────────────────────────────────────

  /**
   * Shows an adaptive banner pinned to the bottom of the screen. A margin lifts
   * it clear of the floating bottom tab bar; the native SDK insets BOTTOM_CENTER
   * for the home indicator, so the safe area is respected. No-op off-native.
   */
  /** In-flight show, shared so near-simultaneous calls can't double-show. */
  private showInFlight: Promise<void> | null = null;

  public async showBanner(): Promise<void> {
    if (!this.isAvailable()) return;
    this.wantBanner = true;
    if (this.bannerShown) return;
    // Share a single in-flight show: two recompute() ticks in the same frame
    // must not race each other into calling the SDK twice.
    if (!this.showInFlight) {
      this.showInFlight = this.doShowBanner().finally(() => {
        this.showInFlight = null;
      });
    }
    return this.showInFlight;
  }

  private async doShowBanner(): Promise<void> {
    // init + show are slow; a hideBanner() can land in between. Re-check the
    // desired state after each await so a hide that arrived mid-flight wins.
    if (!(await this.initialize())) return;
    if (!this.wantBanner) return;
    try {
      const options: BannerAdOptions = {
        adId: this.bannerId(),
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: AdMobService.BANNER_MARGIN_PX,
        isTesting: this.isTesting(),
        npa: false,
      };
      await AdMob.showBanner(options);
      this.bannerShown = true;
      // A hide was requested while we were showing → honour it now.
      if (!this.wantBanner) await this.hideBanner();
    } catch {
      /* banner failed to load — ignore. */
    }
  }

  /** Hides (removes) the native banner. No-op off-native or when not shown. */
  public async hideBanner(): Promise<void> {
    if (!this.isAvailable()) return;
    this.wantBanner = false;
    if (!this.bannerShown) return;
    try {
      await AdMob.removeBanner();
    } catch {
      /* nothing to remove — ignore. */
    } finally {
      this.bannerShown = false;
    }
  }

  // ── Interstitial ─────────────────────────────────────────────────

  /**
   * Prepares + shows a full-screen interstitial, throttled to at most once every
   * few minutes via an in-memory timestamp so it never interrupts the user too
   * often. All errors are swallowed. No-op off-native.
   */
  public async showInterstitial(): Promise<void> {
    if (!this.isAvailable()) return;
    const now = Date.now();
    if (now - this.lastInterstitialAt < AdMobService.INTERSTITIAL_MIN_INTERVAL_MS) return;
    if (!(await this.initialize())) return;
    try {
      await AdMob.prepareInterstitial({ adId: this.interstitialId(), isTesting: this.isTesting() });
      await AdMob.showInterstitial();
      this.lastInterstitialAt = Date.now();
    } catch {
      /* interstitial failed — swallow so the UI flow is never interrupted. */
    }
  }

  // ── Rewarded ─────────────────────────────────────────────────────

  /**
   * Prepares + shows a rewarded video. Resolves `true` ONLY when the reward
   * event actually fired (the user watched far enough to earn it) — a dismiss,
   * a load failure, or any error resolves `false`. No-op (false) off-native.
   */
  public async showRewarded(): Promise<boolean> {
    if (!this.isAvailable()) return false;
    if (!(await this.initialize())) return false;

    let rewarded = false;
    let listener: PluginListenerHandle | undefined;
    try {
      listener = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
        rewarded = true;
      });
      await AdMob.prepareRewardVideoAd({ adId: this.rewardedId(), isTesting: this.isTesting() });
      await AdMob.showRewardVideoAd();
      return rewarded;
    } catch {
      return false;
    } finally {
      try {
        await listener?.remove();
      } catch {
        /* listener already gone — ignore. */
      }
    }
  }

  // ── helpers ──────────────────────────────────────────────────────

  /** Margin (px) so the bottom banner clears the floating tab bar. */
  private static readonly BANNER_MARGIN_PX = 56;

  private bannerId(): string {
    return this.platform.isIOS ? environment.admob.bannerIos : environment.admob.bannerAndroid;
  }

  private interstitialId(): string {
    return this.platform.isIOS
      ? environment.admob.interstitialIos
      : environment.admob.interstitialAndroid;
  }

  private rewardedId(): string {
    return this.platform.isIOS ? environment.admob.rewardedIos : environment.admob.rewardedAndroid;
  }

  /**
   * Whether to flag the request as a test impression. The dev env ships Google's
   * official TEST unit ids, so mark non-production builds as testing to avoid
   * polluting real metrics / invalid-traffic flags.
   */
  private isTesting(): boolean {
    return !environment.production;
  }
}
