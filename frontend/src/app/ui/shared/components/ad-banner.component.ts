import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { Router as AngularRouter, NavigationEnd } from '@angular/router';
import { combineLatest } from 'rxjs';
import { filter } from 'rxjs/operators';

import { BaseComponent } from '@app/ui/shared/base/base.component';
import { LeagueApi } from '@domain/service/api/league.api';
import { Router } from '@domain/ionic/router';
import { League, isPro as leagueIsPro } from '@domain/model/league.model';
import { PlatformService } from '@domain/service/platform/platform.service';
import { AdMobService } from '@domain/service/ads/admob.service';
import { AdSuppressionService } from '@domain/service/ads/ad-suppression.service';

/**
 * House-ad message shown to FREE-tier users. Rotates between upsell
 * messages until AdSense is approved and pasted into the adsense slot.
 */
interface HouseAd {
  text: string;
  cta: string;
}

const HOUSE_ADS: HouseAd[] = [
  { text: 'Sin anuncios + joker + predicciones extra', cta: 'PRO desde 9,99 €' },
  { text: '¿Sabías que PRO te da 10 miembros por liga?', cta: 'Ver planes' },
  { text: 'Predicciones avanzadas solo en PRO 🎯', cta: 'Desbloquear' },
];

/** Interval between house-ad rotations (ms). */
const ROTATE_INTERVAL_MS = 12_000;

const ADSENSE_CLIENT = 'ca-pub-7167111924143466';
const ADSENSE_SLOT = '6446731685';
const ADSENSE_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

/**
 * Slim banner shown only to FREE users on content-rich pages.
 *
 * The AdSense script is loaded lazily (NOT from index.html) so it never
 * runs on login, register, landing, or other non-content screens —
 * required by AdSense policy.
 */
@Component({
  selector: 'app-ad-banner',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Web-only: AdSense (and its house-ad overlay) must NEVER render inside
         the native WebView — AdSense is forbidden in native apps. The native
         shell is served exclusively by the AdMob branch in recompute(). -->
    @if (isWeb && visible && !dismissed && !isNativeAds) {
      <div class="ad-banner" role="complementary" aria-label="Anuncio">
        <!-- AdSense ins always in the visible banner so Google can fill it -->
        <div class="ad-banner__adsense">
          <ins class="adsbygoogle"
               style="display:block"
               data-ad-client="ca-pub-7167111924143466"
               data-ad-slot="6446731685"
               data-ad-format="auto"
               data-full-width-responsive="true"></ins>
        </div>
        <!-- House ad overlay — covers the empty ins until AdSense fills it -->
        @if (!adFilled) {
          <div class="ad-banner__house" (click)="goUpgrade()">
            <span class="ad-banner__label">AD</span>
            <span class="ad-banner__text">{{ currentAd.text }}</span>
            <button type="button" class="ad-banner__cta-btn">
              {{ currentAd.cta }} &rarr;
            </button>
          </div>
        }
        <button
          type="button"
          (click)="dismiss()"
          class="ad-banner__dismiss"
          aria-label="Cerrar anuncio">
          &times;
        </button>
      </div>
    }
  `,
  styles: [`
    .ad-banner {
      position: fixed;
      left: 0;
      right: 0;
      bottom: calc(72px + env(safe-area-inset-bottom));
      z-index: 40;
      min-height: 72px;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      background: rgba(11, 29, 58, 0.92);
      color: #fff;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-top: 1px solid rgba(244, 201, 93, 0.25);
      box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.2);
      font-size: 14px;
      animation: adSlideUp 300ms ease-out;
    }
    @keyframes adSlideUp {
      from { transform: translateY(100%); opacity: 0; }
      to   { transform: translateY(0);    opacity: 1; }
    }
    .ad-banner__adsense { position: absolute; inset: 0; overflow: hidden; }
    .ad-banner__house {
      position: relative; z-index: 1;
      flex: 1; min-width: 0;
      display: flex; align-items: center; gap: 10px;
      cursor: pointer;
    }
    .ad-banner__label {
      flex-shrink: 0;
      padding: 2px 8px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.7);
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .ad-banner__text {
      flex: 1;
      min-width: 0;
      line-height: 1.35;
      font-size: 13px;
    }
    .ad-banner__cta-btn {
      flex-shrink: 0;
      padding: 6px 14px;
      border-radius: 10px;
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      font-weight: 800;
      font-size: 12px;
      box-shadow: 0 4px 10px rgba(244, 201, 93, 0.30);
      white-space: nowrap;
      border: none;
    }
    .ad-banner__dismiss {
      flex-shrink: 0;
      position: relative;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.08);
      color: rgba(255, 255, 255, 0.5);
      font-size: 16px;
      font-weight: 400;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 150ms;
    }
    /* Invisible hit-area extension: 28px visual, 44px touch target (HIG). */
    .ad-banner__dismiss::after {
      content: '';
      position: absolute;
      inset: -8px;
    }
    .ad-banner__dismiss:hover,
    .ad-banner__dismiss:active {
      background: rgba(255, 255, 255, 0.18);
      color: rgba(255, 255, 255, 0.8);
    }
  `],
})
export class AdBannerComponent extends BaseComponent implements OnInit {
  private readonly leagueApi = inject(LeagueApi);
  private readonly router = inject(Router);
  private readonly angularRouter = inject(AngularRouter);
  private readonly platform = inject(PlatformService);
  private readonly adMob = inject(AdMobService);
  private readonly adSuppression = inject(AdSuppressionService);

  /**
   * On the native shell we render NO HTML banner — instead the SAME visibility
   * logic drives a native AdMob banner (show/hide). The web AdSense path is
   * unchanged. Set once in {@link ngOnInit} (platform never changes at runtime).
   */
  public isNativeAds = false;

  /** Web shell only — the HTML/AdSense banner is forbidden inside the native WebView. */
  public isWeb = false;

  /** Whether the component logic wants to show the banner. */
  public visible = false;
  /** Session-scoped dismiss — resets on next app launch / full reload. */
  public dismissed = false;

  public currentAd: HouseAd = HOUSE_ADS[0];
  private adIndex = 0;
  private rotateTimer: ReturnType<typeof setInterval> | null = null;

  public adFilled = false;
  private hasFreeOnly = false;
  /** Stay hidden until leagues are actually fetched — see {@link recompute}. */
  private leaguesLoaded = false;
  private onBlockedRoute = false;
  /** True while a screen (e.g. a PLATINUM league page) is suppressing ads. */
  private adSuppressed = false;
  private adsenseLoaded = false;

  public ngOnInit(): void {
    // Native shell: drive a native AdMob banner instead of the AdSense <ins>.
    // We do NOT initialize the SDK here — doing so fires the ATT + UMP consent
    // prompts at app launch, on top of the onboarding. Initialization is lazy
    // (showBanner() does it) so consent only appears once an authenticated FREE
    // user is actually about to see an ad on a content screen.
    this.isNativeAds = this.platform.isNative && this.adMob.isAvailable();
    this.isWeb = this.platform.isWeb;

    // Combine the list with its loaded flag so an empty *unfetched* store never
    // looks like a "free-only" user — that's what flashed the banner at boot,
    // including (briefly) for paying users on PRO/PLATINUM leagues.
    this.subscribe(
      combineLatest([this.leagueApi.all$(), this.leagueApi.loaded$()]),
      ([leagues, loaded]: [League[], boolean]) => {
        this.leaguesLoaded = loaded;
        // Treat an EMPTY list as "not free-only". `fetchAll()` does
        // `reset() → saveAll()`, and the reset() emits [] for a tick — with
        // `loaded` already true that briefly looked like a free-only user and
        // flipped the banner ON for paying users (then a race left the native
        // banner stuck). Require at least one league, none of them paid.
        this.hasFreeOnly = leagues.length > 0 && !leagues.some((l) => leagueIsPro(l));
        this.recompute();
      },
    );

    this.onBlockedRoute = this.isNonContentRoute(this.angularRouter.url);
    this.subscribe(
      this.angularRouter.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)),
      (e: NavigationEnd) => {
        this.onBlockedRoute = this.isNonContentRoute(e.urlAfterRedirects || e.url);
        this.recompute();
      },
    );

    // PLATINUM league pages (and any other premium context) can force-hide ads.
    this.subscribe(this.adSuppression.suppressed$, (suppressed: boolean) => {
      this.adSuppressed = suppressed;
      this.recompute();
    });

    this.startRotation();
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    this.stopRotation();
    if (this.isNativeAds) {
      void this.adMob.hideBanner();
    }
  }

  // ── visibility logic ─────────────────────────────────────────────

  private recompute(): void {
    const wasVisible = this.visible;
    this.visible =
      this.leaguesLoaded && this.hasFreeOnly && !this.onBlockedRoute && !this.adSuppressed;
    this.cdr.markForCheck();
    // Native: same visibility logic toggles the native banner (no AdSense).
    if (this.isNativeAds) {
      if (this.visible) {
        void this.adMob.showBanner();
      } else {
        void this.adMob.hideBanner();
      }
      return;
    }
    // AdSense only ever loads on the web shell. On native with AdMob disabled
    // (adsEnabled:false) we show nothing at all — never the web fallback.
    if (this.isWeb && this.visible && !wasVisible) {
      this.loadAdsenseScript();
    }
  }

  /**
   * Routes where ads MUST NOT appear (AdSense policy: no ads on screens
   * without publisher content, editing screens, or navigation-only screens).
   */
  private isNonContentRoute(url: string): boolean {
    const path = url.split('?')[0];
    if (path === '/' || path === '') return true;
    if (path.startsWith('/landing')) return true;
    if (path.startsWith('/auth/')) return true;
    if (path.startsWith('/onboarding')) return true;
    if (path.startsWith('/app-login')) return true;
    if (path.startsWith('/app-register')) return true;
    if (path.startsWith('/privacy')) return true;
    if (path.startsWith('/premium/')) return true;
    if (path.startsWith('/admin')) return true;
    if (path.startsWith('/me/')) return true;
    // Public marketing / SEO content pages: anonymous-facing acquisition
    // screens whose primary CTA is "create account". No ads here — keeps them
    // clean for conversion and avoids covering the CTA with the fixed banner.
    // `/laliga` covers /laliga, /laliga/clasificacion and /laliga/calendario.
    if (path.startsWith('/laliga')) return true;
    if (path.startsWith('/como-jugar')) return true;
    if (path.startsWith('/reglas-puntuacion')) return true;
    if (path.startsWith('/preguntas-frecuentes')) return true;
    if (path.startsWith('/about')) return true;
    if (path.startsWith('/contact')) return true;
    if (path.startsWith('/blog')) return true;
    if (/\/predict\//.test(path)) return true;
    if (/\/upgrade$/.test(path)) return true;
    if (/\/leaderboard\/history$/.test(path)) return true;
    if (/\/leagues\/create/.test(path)) return true;
    if (/\/leagues\/join/.test(path)) return true;
    return false;
  }

  private loadAdsenseScript(): void {
    if (this.adsenseLoaded) return;
    this.adsenseLoaded = true;
    const alreadyLoaded = !!document.querySelector(`script[src*="adsbygoogle"]`);
    if (!alreadyLoaded) {
      const script = document.createElement('script');
      script.src = ADSENSE_SRC;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => this.scheduleAdPush();
      document.head.appendChild(script);
    } else {
      this.scheduleAdPush();
    }
  }

  private adPushed = false;

  private scheduleAdPush(): void {
    // Wait one tick so Angular renders the <ins> into the DOM first.
    setTimeout(() => this.pushAd(), 100);
  }

  private pushAd(): void {
    if (this.adPushed) return;
    const ins = document.querySelector('ins.adsbygoogle');
    if (!ins) return;
    this.adPushed = true;
    try {
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch { /* ad blocker or not ready */ }
    setTimeout(() => this.checkAdFilled(), 3000);
  }

  private checkAdFilled(): void {
    const ins = document.querySelector('.adsbygoogle[data-ad-status="filled"]');
    if (ins) {
      this.adFilled = true;
      this.cdr.markForCheck();
    }
  }

  // ── dismiss ──────────────────────────────────────────────────────

  protected dismiss(): void {
    this.dismissed = true;
    this.cdr.markForCheck();
    setTimeout(() => {
      this.dismissed = false;
      this.cdr.markForCheck();
    }, 5 * 60 * 1000);
  }

  // ── house-ad rotation ────────────────────────────────────────────

  private startRotation(): void {
    this.rotateTimer = setInterval(() => {
      this.adIndex = (this.adIndex + 1) % HOUSE_ADS.length;
      this.currentAd = HOUSE_ADS[this.adIndex];
      this.cdr.markForCheck();
    }, ROTATE_INTERVAL_MS);
  }

  private stopRotation(): void {
    if (this.rotateTimer !== null) {
      clearInterval(this.rotateTimer);
      this.rotateTimer = null;
    }
  }

  // ── navigation ───────────────────────────────────────────────────

  protected async goUpgrade(): Promise<void> {
    const first = (await this.firstLeague()) ?? null;
    if (!first) {
      await this.router.navigate(['/leagues/create']);
      return;
    }
    await this.router.navigate(['/leagues', first.id, 'upgrade']);
  }

  private firstLeague(): Promise<League | null> {
    return new Promise((resolve) => {
      const sub = this.leagueApi.all$().subscribe((list) => {
        resolve(list[0] ?? null);
        setTimeout(() => sub.unsubscribe(), 0);
      });
    });
  }
}
