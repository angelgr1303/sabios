import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { TranslocoModule } from '@ngneat/transloco';

/**
 * Per-league configuration controls, shared by the create wizard's config step
 * and the league settings page. Presentational only — it owns no API calls.
 *
 * Currently exposes a single "Activar SabiCoins" toggle, but is structured so
 * more per-league toggles can be added as further config rows.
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
      </div>
    </ng-container>
  `,
})
export class LeagueConfigFormComponent {
  @Input() coinsEnabled = false;
  @Input() disabled = false;

  /** Emits the new `coinsEnabled` value whenever the toggle flips. */
  @Output() coinsEnabledChange = new EventEmitter<boolean>();

  protected onCoinsChange(event: Event): void {
    const checked = (event as CustomEvent<{ checked: boolean }>).detail?.checked ?? false;
    this.coinsEnabled = checked;
    this.coinsEnabledChange.emit(checked);
  }
}
