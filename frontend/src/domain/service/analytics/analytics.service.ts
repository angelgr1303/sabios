import { Injectable, inject } from '@angular/core';
import { Router as AngularRouter, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Capacitor } from '@capacitor/core';
import { environment } from '@env/environment';

/**
 * Google Analytics 4 wrapper — campaign / UTM attribution for the public web.
 *
 * Why it exists: TikTok (and any) paid traffic lands on
 * `…/landing?utm_source=…&utm_campaign=…`. GA4 reads those `utm_*` params from
 * the FIRST page_view's `page_location` and attributes the whole session to the
 * campaign, so "Adquisición → Origen/Medio/Campaña" tells us how many visits —
 * and, via the `purchase` event on the Stripe success page, how many SALES —
 * came from each campaign.
 *
 * LCP-safe: the ~45 KB `gtag.js` is loaded lazily (NOT from index.html) only
 * AFTER `window.load` and on the next idle tick, so it never competes with the
 * landing's Largest Contentful Paint. The lightweight `gtag` stub + `dataLayer`
 * are created synchronously so page_view / purchase calls queue and flush once
 * the library arrives.
 *
 * No-ops when `gaMeasurementId` is empty (e.g. before the GA4 property exists)
 * or on the native Capacitor app — it only runs on a real web browser.
 *
 * Rollback: drop the `init()` APP_INITIALIZER in app.config.ts and the
 * `trackPurchase()` call in success.page.ts; with no callers this file is inert.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private static readonly GTAG_BASE = 'https://www.googletagmanager.com/gtag/js';

  /** One-time pay price per tier (EUR). Mirrors the Stripe prices / index.html offers. */
  private static readonly TIER_VALUE_EUR: Record<string, number> = { pro: 10, platinum: 15 };

  private readonly router = inject(AngularRouter);
  private readonly measurementId =
    ((environment as Record<string, unknown>)['gaMeasurementId'] as string) || '';
  private started = false;

  /** GA runs only with a configured ID, in a real browser, never in the native app. */
  private get enabled(): boolean {
    return (
      !!this.measurementId &&
      typeof document !== 'undefined' &&
      !Capacitor.isNativePlatform()
    );
  }

  /**
   * Called once at app start (non-blocking). Installs the gtag stub + a
   * per-route page_view stream synchronously, then schedules the real script
   * download for after-load/idle so LCP is untouched. Idempotent.
   */
  public init(): void {
    if (this.started || !this.enabled) return;
    this.started = true;

    const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    // gtag MUST push the live `arguments` object (not an array) — GA reads it.
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      (w.dataLayer as unknown[]).push(arguments);
    };

    w.gtag('js', new Date());
    // send_page_view:false — we emit page_view ourselves per route so the very
    // first one carries the landing URL incl. ?utm_source=… (the router's
    // urlAfterRedirects preserves the query string), keeping campaign attribution.
    w.gtag('config', this.measurementId, { send_page_view: false });

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        const url = e.urlAfterRedirects;
        w.gtag!('event', 'page_view', {
          page_location: window.location.origin + url,
          page_path: url,
          page_title: document.title,
        });
      });

    const boot = (): void => this.whenIdle(() => this.injectScript());
    if (document.readyState === 'complete') boot();
    else window.addEventListener('load', boot, { once: true });
  }

  /**
   * Records a completed purchase as the GA4 `purchase` event so it can be marked
   * as a key event / conversion. Attributed to the original campaign via the
   * persistent `_ga` first-party session. No-ops when GA is disabled.
   */
  public trackPurchase(params: { tier: string; leagueId?: string | null; transactionId?: string | null }): void {
    if (!this.enabled) return;
    const w = window as unknown as { gtag?: (...a: unknown[]) => void };
    if (!w.gtag) return;

    const tier = (params.tier || '').toLowerCase();
    const value = AnalyticsService.TIER_VALUE_EUR[tier] ?? 0;
    w.gtag('event', 'purchase', {
      transaction_id: params.transactionId || params.leagueId || undefined,
      value,
      currency: 'EUR',
      items: [{ item_id: tier, item_name: `Liga ${tier.toUpperCase()}`, price: value, quantity: 1 }],
    });
  }

  private whenIdle(cb: () => void): void {
    const ric = (window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
    }).requestIdleCallback;
    if (ric) ric(cb, { timeout: 3000 });
    else setTimeout(cb, 1200);
  }

  private injectScript(): void {
    const src = `${AnalyticsService.GTAG_BASE}?id=${this.measurementId}`;
    if (document.querySelector(`script[src="${src}"]`)) return;
    const s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }
}
