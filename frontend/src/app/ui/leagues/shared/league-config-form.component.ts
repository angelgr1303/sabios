import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { TranslocoModule } from '@ngneat/transloco';

import { PurchaseType, PURCHASE_TYPES } from '@domain/model/league.model';

/** i18n label key per coin-spend power-up, in canonical UI order. */
const PURCHASE_LABEL_KEY: Record<PurchaseType, string> = {
  sabotage: 'leagues.settings.purchasesSabotage',
  shield: 'leagues.settings.purchasesShield',
  repick: 'leagues.settings.purchasesRepick',
  double_or_nothing: 'leagues.settings.purchasesDoubleOrNothing',
  spy: 'leagues.settings.purchasesSpy',
  paid_place: 'leagues.settings.purchasesPaidPlace',
};

/**
 * Per-league configuration controls, shared by the create wizard's config step
 * and the league settings page. Presentational only — it owns no API calls.
 *
 * Exposes the "Activar SabiCoins" toggle plus, when coins are enabled, a row of
 * per-power-up toggles letting the owner allow/deny each coin-spend purchase.
 */
@Component({
  selector: 'app-league-config-form',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <div class="flex flex-col gap-3">
        <!-- SabiCoins -->
        <div class="flex items-start gap-3 rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3
                    dark:bg-slate-800 dark:ring-slate-700">
          <div class="w-10 h-10 rounded-xl bg-sabios-gold/15 flex items-center justify-center shrink-0">
            <img src="assets/icons/sabicoin.svg" alt="" width="28" height="28" style="width:28px;height:28px;" />
          </div>
          <div class="flex-1 min-w-0">
            <p class="font-bold text-sabios-primary dark:text-white">{{ t('leagues.config.coinsToggle') }}</p>
            <p class="text-xs text-sabios-muted mt-0.5">{{ t('leagues.config.coinsHint') }}</p>
          </div>
          <ion-toggle
            color="warning"
            [checked]="coinsEnabled"
            [disabled]="disabled"
            (ionChange)="onCoinsChange($event)"
            [attr.aria-label]="t('leagues.config.coinsToggle')">
          </ion-toggle>
        </div>

        <!-- Allowed power-up purchases (only meaningful when coins are on) -->
        @if (showPurchases && coinsEnabled) {
          <div class="rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3
                      dark:bg-slate-800 dark:ring-slate-700">
            <p class="font-bold text-sabios-primary dark:text-white">
              {{ t('leagues.settings.purchasesSection') }}
            </p>
            <p class="text-xs text-sabios-muted mt-0.5">{{ t('leagues.settings.purchasesHint') }}</p>
            <div class="flex flex-col divide-y divide-slate-100 dark:divide-slate-700 mt-2">
              @for (p of purchaseTypes; track p) {
                <div class="flex items-center justify-between py-2.5">
                  <span class="text-sm font-semibold text-sabios-primary dark:text-white pr-3">
                    {{ t(labelKey(p)) }}
                  </span>
                  <ion-toggle
                    color="warning"
                    [checked]="allowedSet().has(p)"
                    [disabled]="disabled"
                    (ionChange)="onPurchaseChange(p, $event)"
                    [attr.aria-label]="t(labelKey(p))">
                  </ion-toggle>
                </div>
              }
            </div>
          </div>
        }
      </div>
    </ng-container>
  `,
})
export class LeagueConfigFormComponent {
  @Input() coinsEnabled = false;
  @Input() disabled = false;

  /** Whether the per-purchase power-up toggles section is shown at all. */
  @Input() showPurchases = false;

  /**
   * Reactive mirror of the currently-allowed coin-spend power-ups. Backing a
   * `signal` (rather than reading the raw `@Input`) guarantees the OnPush
   * template re-evaluates each toggle's `[checked]` binding the instant the
   * local set changes — both on user toggle and when the parent re-feeds the
   * persisted truth — without depending on `@Input` reference identity.
   */
  protected readonly allowedSet = signal<Set<PurchaseType>>(new Set(PURCHASE_TYPES));

  /** The currently-allowed coin-spend power-up types. */
  @Input() set allowedPurchases(value: Set<PurchaseType>) {
    // Always store a fresh copy so the parent and child never share a mutable
    // reference, and so the signal change fires even if the parent re-emits the
    // same Set instance it received from us.
    this.allowedSet.set(new Set(value));
  }
  get allowedPurchases(): Set<PurchaseType> {
    return this.allowedSet();
  }

  /** Emits the new `coinsEnabled` value whenever the toggle flips. */
  @Output() coinsEnabledChange = new EventEmitter<boolean>();
  /** Emits the full updated set of allowed purchases whenever a toggle flips. */
  @Output() allowedPurchasesChange = new EventEmitter<Set<PurchaseType>>();

  protected readonly purchaseTypes = PURCHASE_TYPES;

  protected labelKey(p: PurchaseType): string {
    return PURCHASE_LABEL_KEY[p];
  }

  protected onCoinsChange(event: Event): void {
    const checked = (event as CustomEvent<{ checked: boolean }>).detail?.checked ?? false;
    this.coinsEnabled = checked;
    this.coinsEnabledChange.emit(checked);
  }

  protected onPurchaseChange(p: PurchaseType, event: Event): void {
    const checked = (event as CustomEvent<{ checked: boolean }>).detail?.checked ?? false;
    // Immutable update: build a brand-new Set, push it into the signal (which
    // re-renders the OnPush template at once), then emit a *separate* copy so a
    // consumer that stores the emitted Set can never alias our internal state.
    const next = new Set(this.allowedSet());
    if (checked) {
      next.add(p);
    } else {
      next.delete(p);
    }
    this.allowedSet.set(next);
    this.allowedPurchasesChange.emit(new Set(next));
  }
}
