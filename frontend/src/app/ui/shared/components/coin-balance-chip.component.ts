import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable } from 'rxjs';

import { WalletStore } from '@domain/store/wallet.store';

/**
 * Small gold pill showing the user's global SabiCoins balance.
 *
 *   <app-coin-balance-chip></app-coin-balance-chip>
 *
 * Reactive: subscribes to {@link WalletStore.balance$} via the async pipe, so
 * any credit/debit that updates the store re-renders the chip automatically.
 */
@Component({
  selector: 'app-coin-balance-chip',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-3 py-1
             bg-amber-100 text-amber-800 ring-1 ring-amber-300/60
             text-xs font-bold tracking-wide leading-[1.25rem]">
      <span aria-hidden="true">🪙</span>
      <span>{{ balance$ | async }}</span>
    </span>
  `,
  styles: [
    `
      :host-context(.dark) span.inline-flex {
        background-color: rgba(120, 53, 15, 0.35);
        color: #fcd34d;
        box-shadow: inset 0 0 0 1px rgba(252, 211, 77, 0.35);
      }
    `,
  ],
})
export class CoinBalanceChipComponent {
  private readonly walletStore = inject(WalletStore);

  public readonly balance$: Observable<number> = this.walletStore.balance$;
}
