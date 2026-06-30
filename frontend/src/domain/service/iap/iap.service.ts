import { Injectable, inject } from '@angular/core';
import { Purchases, PurchasesPackage } from '@revenuecat/purchases-capacitor';

import { PlatformService } from '@domain/service/platform/platform.service';
import { CoinPackId } from '@domain/model/wallet.model';
import { environment } from '@env/environment';

/** Result of a native purchase attempt. */
export type IapOutcome = 'purchased' | 'cancelled' | 'unavailable' | 'error';

/**
 * Native In-App Purchases for SabiCoins via RevenueCat (StoreKit on iOS, Play
 * Billing on Android). Apple/Google forbid selling in-app digital goods through
 * Stripe, so on the native shell coin packs MUST go through IAP — Stripe stays
 * the web-only path (see CoinApi.createCheckoutSession).
 *
 * Crediting is server-authoritative: after a successful purchase the RevenueCat
 * → backend webhook credits the wallet; the caller just refetches the balance.
 *
 * Everything is gated by {@link isAvailable}: when `environment.iapEnabled` is
 * false or no RevenueCat key is set (i.e. store products not configured yet),
 * the service reports `unavailable` and the Tienda shows an appropriate message
 * instead of charging — so the app never violates store policy or crashes.
 */
@Injectable({ providedIn: 'root' })
export class IapService {
  private readonly platform = inject(PlatformService);
  private configured = false;

  /** Whether native IAP can be used right now. */
  public isAvailable(): boolean {
    return this.platform.isNative && environment.iapEnabled && !!this.apiKey();
  }

  /** Attempts to buy a coin pack through the store. */
  public async purchase(pack: CoinPackId): Promise<IapOutcome> {
    if (!this.isAvailable()) return 'unavailable';
    if (!(await this.ensureConfigured())) return 'unavailable';

    try {
      const offerings = await Purchases.getOfferings();
      const packages: PurchasesPackage[] = offerings.current?.availablePackages ?? [];
      const wanted = this.productId(pack);
      const match = packages.find(
        (p) =>
          p.product.identifier === wanted ||
          p.identifier === pack ||
          p.product.identifier.includes(pack),
      );
      if (!match) return 'unavailable';

      await Purchases.purchasePackage({ aPackage: match });
      return 'purchased';
    } catch (err: unknown) {
      return this.isUserCancelled(err) ? 'cancelled' : 'error';
    }
  }

  private apiKey(): string {
    return this.platform.isIOS
      ? environment.revenueCatApiKeyApple
      : environment.revenueCatApiKeyGoogle;
  }

  /** Store product identifier for a pack — must match the store configuration. */
  private productId(pack: CoinPackId): string {
    return `app.sabios.coins.${pack}`;
  }

  private async ensureConfigured(): Promise<boolean> {
    if (this.configured) return true;
    const apiKey = this.apiKey();
    if (!apiKey) return false;
    try {
      await Purchases.configure({ apiKey });
      this.configured = true;
      return true;
    } catch {
      return false;
    }
  }

  private isUserCancelled(err: unknown): boolean {
    const e = err as { code?: string; userCancelled?: boolean } | null;
    return !!e && (e.userCancelled === true || e.code === 'PurchaseCancelledError');
  }
}
