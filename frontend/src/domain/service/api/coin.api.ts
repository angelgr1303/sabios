import { Injectable, inject } from '@angular/core';

import { ApiClient } from '../network/api.client';
import { WalletStore } from '@domain/store/wallet.store';
import { Wallet } from '@domain/model/wallet.model';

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

/** Server response to `GET /user/coins/balance`. Mirrors backend `WalletView`. */
interface WalletViewResponse {
  userId: string;
  balance: number;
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

  /** Fetches a newest-first page of the user's coin ledger history. */
  public async fetchHistory(limit = 50, offset = 0): Promise<CoinLedgerEntry[]> {
    return await this.api.get<CoinLedgerEntry[]>('/user/coins/history', { limit, offset });
  }
}
