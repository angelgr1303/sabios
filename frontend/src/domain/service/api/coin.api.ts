import { Injectable, inject } from '@angular/core';

import { ApiClient } from '../network/api.client';
import { WalletStore } from '@domain/store/wallet.store';
import { Wallet, CoinPack, CoinPackId, COIN_PACKS } from '@domain/model/wallet.model';

/** One row of the user's SabiCoins ledger history. Mirrors backend `CoinLedgerEntryView`. */
export interface CoinLedgerEntry {
  id: string;
  reason: string;
  /** Signed: positive = credit, negative = debit. */
  delta: number;
  refType: string;
  refId: string;
  balanceAfter: number;
  /** ISO datetime string. */
  createdAt: string;
}

/** A page of ledger rows plus whether another page exists (infinite scroll). */
export interface CoinLedgerPage {
  rows: CoinLedgerEntry[];
  hasMore: boolean;
}

/** Raw `GET /user/coins/history` envelope. Mirrors the backend response. */
interface CoinLedgerPageResponse {
  rows: CoinLedgerEntry[];
  limit: number;
  offset: number;
  hasMore: boolean;
}

/** Server response to `GET /user/coins/balance`. Mirrors backend `WalletView`. */
interface WalletViewResponse {
  userId: string;
  balance: number;
}

/** Server response to `GET /user/coins/rewards` — coins earned per correct prediction. */
export interface CoinRewards {
  matchExact: number;
  matchOutcome: number;
  matchMvp: number;
  matchScorer: number;
  /** Present since the match_assister pick shipped; optional for older backends. */
  matchAssister?: number;
  matchCards: number;
  globalCorrect: number;
}

/** One pack row from `GET /user/coins/packs`. Mirrors the backend pack view. */
interface CoinPackResponse {
  id: CoinPackId;
  coins: number;
  basePriceEur: number;
  /** Present + non-null only when a sale is live. */
  salePriceEur?: number | null;
  onSale: boolean;
}

/**
 * Server response to `GET /user/coins/reward-video` (and the shape returned by
 * the POST after a successful claim, plus `applied/granted/balance`). Drives the
 * "watch a video for coins" card: how many videos remain today and the per-video
 * reward. The daily cap is enforced server-side; this is only for UX.
 */
export interface VideoRewardState {
  /** Coins granted per rewarded video. */
  reward: number;
  /** Max rewarded videos per user per calendar day. */
  cap: number;
  /** How many the user has already cashed in today. */
  usedToday: number;
  /** Videos still claimable today (`cap - usedToday`, floored at 0). */
  remaining: number;
}

/** Server response to `POST /user/coins/checkout/{pack}`. */
export interface CoinCheckoutSession {
  /** Stripe-hosted checkout URL to redirect to. Absent when {@link devUnlock}. */
  checkoutUrl?: string;
  /**
   * Dev-mode flag: when `true` (Stripe price not configured for this pack), no
   * real charge happened. The client should just refetch the wallet.
   */
  devUnlock?: boolean;
}

/**
 * `/user/coins/*` API service — reads the user's global SabiCoins wallet.
 *
 * Routes:
 *  - `GET /user/coins/balance` → fetchWallet (hydrates {@link WalletStore})
 *  - `GET /user/coins/history` → fetchHistory
 */
@Injectable({ providedIn: 'root' })
export class CoinApi {
  private readonly api = inject(ApiClient);
  private readonly walletStore = inject(WalletStore);

  /** Fetches the current balance and pushes it into the wallet store. */
  public async fetchWallet(): Promise<void> {
    const view = await this.api.get<WalletViewResponse>('/user/coins/balance');
    const wallet: Wallet = { balance: view.balance };
    this.walletStore.save(wallet);
    this.walletStore.snapshot();
  }

  /**
   * Fetches a newest-first page of the user's coin ledger history. The backend
   * paginates by {@code limit}/{@code offset} and returns {@code hasMore} so the
   * Tienda can load the ledger progressively (infinite scroll) — heavy
   * spenders/buyers may have thousands of rows. Tolerates the legacy bare-array
   * shape so an un-restarted backend still works (derives hasMore from length).
   */
  public async fetchHistory(limit = 50, offset = 0): Promise<CoinLedgerPage> {
    const res = await this.api.get<CoinLedgerPageResponse | CoinLedgerEntry[]>(
      '/user/coins/history',
      { limit, offset },
    );
    if (Array.isArray(res)) {
      return { rows: res, hasMore: res.length === limit };
    }
    return { rows: res.rows ?? [], hasMore: res.hasMore ?? false };
  }

  /** Fetches how many SabiCoins each correct prediction awards (app-level constants). */
  public async fetchRewards(): Promise<CoinRewards> {
    return await this.api.get<CoinRewards>('/user/coins/rewards');
  }

  /**
   * Fetches the purchasable packs with their CURRENT (server-authoritative)
   * prices, so the Tienda reflects any live admin sale. The marketing
   * `bonusLabel` stays client-side ({@link COIN_PACKS}); base/sale prices and
   * coin amounts come from the server. Falls back to the static catalog if the
   * endpoint is unavailable.
   */
  public async fetchPacks(): Promise<CoinPack[]> {
    try {
      const rows = await this.api.get<CoinPackResponse[]>('/user/coins/packs');
      return rows.map((row) => {
        const fallback = COIN_PACKS.find((p) => p.id === row.id);
        return {
          id: row.id,
          coins: row.coins,
          priceEur: row.basePriceEur,
          bonusLabel: fallback?.bonusLabel,
          salePriceEur: row.salePriceEur ?? undefined,
          onSale: row.onSale,
        } satisfies CoinPack;
      });
    } catch {
      return COIN_PACKS;
    }
  }

  /**
   * Starts a Stripe Checkout for a SabiCoins pack.
   *
   * Returns `{ checkoutUrl }` to redirect to Stripe, or `{ devUnlock: true }`
   * when Stripe isn't configured for the pack (dev) — in which case no charge
   * happened and the caller should refetch the wallet.
   */
  public async createCheckoutSession(pack: CoinPackId): Promise<CoinCheckoutSession> {
    return await this.api.post<CoinCheckoutSession>(`/user/coins/checkout/${pack}`, {});
  }

  /**
   * Reads today's rewarded-video state (per-video reward, daily cap and how many
   * videos remain today). Lets the Tienda show "{remaining}/{cap} restantes" and
   * disable the button when the server-enforced cap is exhausted.
   */
  public async fetchVideoRewardState(): Promise<VideoRewardState> {
    return await this.api.get<VideoRewardState>('/user/coins/reward-video');
  }

  /**
   * Credits the wallet for watching a rewarded video ad (native AdMob). The
   * award amount AND the daily cap are server-authoritative; the client only
   * signals that a reward event fired. The server rejects (HTTP 409) once the
   * daily cap is reached. Refetches the balance and returns the fresh
   * {@link VideoRewardState} so the card can update remaining/disabled.
   */
  public async rewardVideo(): Promise<VideoRewardState> {
    const state = await this.api.post<VideoRewardState>('/user/coins/reward-video', {});
    await this.fetchWallet();
    return state;
  }
}
