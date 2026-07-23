import { Injectable, inject } from '@angular/core';
import { PRODUCT_CATEGORY, Purchases, PurchasesPackage } from '@revenuecat/purchases-capacitor';

import { PlatformService } from '@domain/service/platform/platform.service';
import { AuthStore } from '@domain/store/auth/auth.store';
import { CoinPackId } from '@domain/model/wallet.model';
import { UpgradeTier } from '@domain/service/api/premium.api';
import { environment } from '@env/environment';

/** Result of a native purchase attempt. */
export type IapOutcome = 'purchased' | 'cancelled' | 'unavailable' | 'error';

/**
 * Native In-App Purchases via RevenueCat (StoreKit on iOS, Play Billing on
 * Android): SabiCoins packs AND league tier upgrades (PRO / PLATINUM).
 * Apple/Google forbid selling in-app digital goods through Stripe, so on the
 * native shell these MUST go through IAP — Stripe stays the web-only path
 * (see CoinApi/PremiumApi.createCheckoutSession).
 *
 * Everything is server-authoritative: after a successful purchase the
 * RevenueCat → backend webhook credits the wallet / upgrades the league; the
 * caller just refetches until the effect reflects.
 *
 * Everything is gated by {@link isAvailable}: when `environment.iapEnabled` is
 * false or no RevenueCat key is set (i.e. store products not configured yet),
 * the service reports `unavailable` and the UI shows an appropriate message
 * instead of charging — so the app never violates store policy or crashes.
 */
@Injectable({ providedIn: 'root' })
export class IapService {
  private readonly platform = inject(PlatformService);
  private readonly authStore = inject(AuthStore);
  private configured = false;
  /** RevenueCat app_user_id the SDK is currently logged in as. */
  private configuredFor: string | null = null;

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

  /**
   * Attempts to buy a league tier upgrade (PRO / PLATINUM) through the store.
   *
   * The backend webhook needs to know WHICH league this purchase upgrades, so
   * the league id travels as the `league_id` subscriber attribute: it is set
   * (and force-synced) BEFORE purchasing — if that fails we abort, because a
   * charge without league attribution would end up in manual reconciliation.
   */
  public async purchaseTier(tier: UpgradeTier, leagueId: string): Promise<IapOutcome> {
    if (!this.isAvailable()) return 'unavailable';
    if (!(await this.ensureConfigured())) return 'unavailable';

    try {
      await Purchases.setAttributes({ league_id: leagueId });
      await Purchases.syncAttributesAndOfferingsIfNeeded();
    } catch {
      return 'error';
    }

    try {
      const wanted = this.tierProductId(tier);
      // Tier products are one-shot non-subscriptions and live outside the
      // coins offering, so they are fetched by id instead of via offerings.
      const { products } = await Purchases.getProducts({
        productIdentifiers: [wanted],
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      });
      const product = products.find((p) => p.identifier === wanted) ?? products[0];
      if (!product) return 'unavailable';

      await Purchases.purchaseStoreProduct({ product });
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

  /** Store product identifier for a league tier — must match the store configuration. */
  private tierProductId(tier: UpgradeTier): string {
    return `app.sabios.tier.${tier}`;
  }

  /**
   * Configures the SDK identified as OUR user id. Crediting is done by the
   * RevenueCat → backend webhook, which needs `app_user_id` to equal the
   * Sabios user id — an anonymous configure would produce purchases the
   * backend cannot attribute (coins paid but never credited).
   */
  private async ensureConfigured(): Promise<boolean> {
    const userId = this.authStore.syncUser()?.id ?? null;
    if (!userId) return false;
    if (this.configured && this.configuredFor === userId) return true;
    const apiKey = this.apiKey();
    if (!apiKey) return false;
    try {
      if (!this.configured) {
        await Purchases.configure({ apiKey, appUserID: userId });
        this.configured = true;
      } else {
        // Same install, different session user → switch identities.
        await Purchases.logIn({ appUserID: userId });
      }
      this.configuredFor = userId;
      return true;
    } catch {
      return false;
    }
  }

  private isUserCancelled(err: unknown): boolean {
    // The RevenueCat Capacitor plugin surfaces a user-cancelled purchase in
    // several shapes depending on platform/version: `userCancelled: true`,
    // numeric PURCHASE_CANCELLED code ("1"), or just the message text.
    const e = err as { code?: string | number; userCancelled?: boolean; message?: string } | null;
    if (!e) return false;
    if (e.userCancelled === true) return true;
    const code = String(e.code ?? '');
    if (code === '1' || code === 'PURCHASE_CANCELLED' || code === 'PurchaseCancelledError') return true;
    return /cancel/i.test(e.message ?? '');
  }
}
