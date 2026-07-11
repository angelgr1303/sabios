import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';

import { WalletStore } from '@domain/store/wallet.store';
import { CoinApi } from '@domain/service/api/coin.api';
import { countUp, pulse } from '@domain/function/animation.helper';
import { HapticsService } from '@domain/service/haptics/haptics.service';

/**
 * Small gold pill showing the user's global SabiCoins balance.
 *
 *   <app-coin-balance-chip></app-coin-balance-chip>
 *
 * Reactive: subscribes to {@link WalletStore.balance$}. On every balance change
 * the displayed number tweens (count-up via rAF) and the pill does a subtle
 * scale-pop — so earning/spending/buying coins feels tactile. Both effects are
 * compositor-only (transform/opacity) and auto-disabled under reduced motion.
 *
 * The icon markup is intentionally untouched (owned elsewhere); only the number
 * and the pill's scale are animated.
 */
@Component({
  selector: 'app-coin-balance-chip',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      #pill
      class="sb-display inline-flex items-center gap-1.5 rounded-full px-3 py-1
             text-xs font-bold tracking-wide leading-[1.25rem] sb-coin-pill">
      <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14"
           class="-ml-0.5" style="width:14px;height:14px;" />
      <span #count>{{ display }}</span>
    </span>
  `,
  styles: [
    `
      /* Oro de marca (antes amber de Tailwind, fuera de paleta). */
      .sb-coin-pill {
        background: rgba(244, 201, 93, 0.16);
        color: #a97c17;
        box-shadow: inset 0 0 0 1px rgba(214, 165, 46, 0.45);
      }
      :host-context(.dark) .sb-coin-pill {
        background: rgba(244, 201, 93, 0.12);
        color: var(--sabios-accent);
        box-shadow: inset 0 0 0 1px rgba(244, 201, 93, 0.35);
      }
    `,
  ],
})
export class CoinBalanceChipComponent implements OnInit, OnDestroy {
  private readonly walletStore = inject(WalletStore);
  private readonly coinApi = inject(CoinApi);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly haptics = inject(HapticsService);

  @ViewChild('pill', { static: true }) private pill!: ElementRef<HTMLElement>;

  /** The number currently shown — tweened toward the store balance on change. */
  protected display = 0;

  private sub?: Subscription;
  private first = true;

  public ngOnInit(): void {
    // Ensure the balance is fresh whenever the chip is shown. On a fresh
    // form login the boot-time wallet hydration doesn't re-run, so without
    // this the home chip read 0 until the user opened the Tienda.
    void this.coinApi.fetchWallet().catch(() => undefined);

    this.sub = this.walletStore.balance$.subscribe((balance) => {
      if (this.first) {
        // First emission: snap, no animation (avoids a count-up from 0 on load).
        this.display = balance;
        this.first = false;
        this.cdr.markForCheck();
        return;
      }
      if (balance === this.display) return;
      const from = this.display;
      // Tactile reinforcement: a success bump when coins come in, a light tap
      // when they're spent.
      if (balance > from) this.haptics.success();
      else this.haptics.tap();
      pulse(this.pill?.nativeElement);
      // rAF ticks run outside Angular's zone awareness for OnPush — mark each.
      countUp(from, balance, 600, (v) => {
        this.display = v;
        this.cdr.markForCheck();
      });
    });
  }

  public ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
