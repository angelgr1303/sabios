import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { Wallet, emptyWallet } from '@domain/model/wallet.model';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface WalletState {
  wallet: Wallet;
  /** True once the balance has been fetched at least once this session. */
  loaded: boolean;
}

const NAMESPACE = '__sabios_wallet__';

function emptyState(): WalletState {
  return { wallet: emptyWallet(), loaded: false };
}

/**
 * Holds the user's global SabiCoins balance. Per-user store — MUST be reset on
 * logout (registered in `SabiosBootstrap.resetAllStores`).
 */
@Injectable({ providedIn: 'root' })
export class WalletStore extends ComponentStore<WalletState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly wallet$: Observable<Wallet> = this.select((s) => s.wallet);
  public readonly balance$: Observable<number> = this.wallet$.pipe(map((w) => w.balance));
  public readonly loaded$: Observable<boolean> = this.select((s) => s.loaded);

  public syncBalance(): number {
    return this.get().wallet.balance;
  }

  public readonly save = this.updater<Wallet>((state, wallet) => ({
    ...state,
    wallet,
    loaded: true,
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<WalletState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
