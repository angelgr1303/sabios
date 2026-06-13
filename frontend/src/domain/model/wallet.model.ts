/**
 * The user's global SabiCoins balance. SabiCoins are an in-game currency:
 * earned by getting predictions right and (optionally) bought in the Tienda.
 * They are NOT money, NOT a bet, and can never be cashed out — they only buy
 * in-game power-ups. Balance is global per user (not per league).
 */
export interface Wallet {
  balance: number;
}

export function emptyWallet(): Wallet {
  return { balance: 0 };
}

/** A purchasable coin pack. Identifiers mirror the backend `coinPack` discriminator. */
export type CoinPackId = 'small' | 'medium' | 'large';

export interface CoinPack {
  id: CoinPackId;
  coins: number;
  priceEur: number;
  /** Optional marketing label, e.g. "+10%". */
  bonusLabel?: string;
  /**
   * Discounted price (EUR) when an admin sale is live for this pack. When set
   * (and {@link onSale}), the Tienda shows it prominently with {@link priceEur}
   * struck through. The granted {@link coins} amount is unchanged.
   */
  salePriceEur?: number;
  /** True when an admin sale is currently effective for this pack. */
  onSale?: boolean;
}

/**
 * Default pack catalog (display only — the granted amount is server-authoritative
 * via Stripe metadata; never trust these numbers for crediting). Amounts/prices
 * are tunable and may later come from a config endpoint.
 */
export const COIN_PACKS: CoinPack[] = [
  { id: 'small', coins: 500, priceEur: 1.99 },
  { id: 'medium', coins: 1500, priceEur: 4.99, bonusLabel: '+10%' },
  { id: 'large', coins: 4000, priceEur: 9.99, bonusLabel: '+25%' },
];
