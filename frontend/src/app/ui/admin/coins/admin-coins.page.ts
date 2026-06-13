import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AdminApi, AdminCoinPackRow } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';

/**
 * Admin "Ofertas de SabiCoins". Quick discounts on coin packs: drop a pack's
 * price before a big jornada to drive purchases, then clear it. The granted
 * coin amount is never affected — only the price.
 */
@Component({
  selector: 'app-admin-coins',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Ofertas de SabiCoins"
      subtitle="Pon un pack en oferta (precio rebajado) antes de una jornada grande y quítala después. La cantidad de monedas no cambia.">
    </app-admin-page-header>

    <div class="admin-card admin-table-wrap">
      <div *ngIf="busy" class="admin-empty">Cargando…</div>

      <table *ngIf="!busy" class="admin-table">
        <thead>
          <tr>
            <th>Pack</th>
            <th>Monedas</th>
            <th>Precio base</th>
            <th>Precio oferta (€)</th>
            <th>Stripe price id (opcional)</th>
            <th>Hasta (opcional)</th>
            <th>Estado</th>
            <th class="admin-table__actions">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let row of rows; trackBy: trackById">
            <td class="admin-mono">{{ row.id }}</td>
            <td>{{ row.coins }}</td>
            <td>{{ row.basePriceEur?.toFixed(2) }} €</td>
            <td>
              <input
                type="number"
                step="0.01"
                min="0"
                class="admin-input"
                placeholder="{{ row.basePriceEur?.toFixed(2) }}"
                [(ngModel)]="form[row.id].salePriceEur" />
            </td>
            <td>
              <input
                type="text"
                class="admin-input admin-mono"
                placeholder="price_..."
                [(ngModel)]="form[row.id].saleStripePriceId" />
            </td>
            <td>
              <input
                type="datetime-local"
                class="admin-input"
                [(ngModel)]="form[row.id].activeUntil" />
            </td>
            <td>
              <span class="admin-badge"
                    [class.admin-badge--green]="row.onSale"
                    [class.admin-badge--muted]="!row.onSale">
                {{ row.onSale ? 'En oferta' : 'Sin oferta' }}
              </span>
              <div *ngIf="row.onSale && row.salePriceEur != null" class="admin-cell-sub">
                {{ row.salePriceEur.toFixed(2) }} €
                <span *ngIf="row.activeUntil"> · hasta {{ row.activeUntil | date:'short' }}</span>
              </div>
            </td>
            <td class="admin-table__actions">
              <button
                type="button"
                class="admin-btn admin-btn--primary"
                (click)="onSet(row)">
                <ion-icon name="pricetag-outline"></ion-icon>
                Poner oferta
              </button>
              <button
                type="button"
                class="admin-btn admin-btn--ghost"
                [disabled]="!row.onSale && !row.active"
                (click)="onClear(row)">
                <ion-icon name="close-outline"></ion-icon>
                Quitar oferta
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <p class="admin-cell-sub" style="margin-top: 12px;">
        Nota: para cobrar realmente el precio rebajado en producción debes indicar un
        <strong>Stripe price id</strong> con ese importe. Sin él, la oferta solo cambia el
        precio mostrado y el cobro seguiría siendo el precio base.
      </p>
    </div>
  `,
  styleUrls: ['../shared/admin-table.styles.css'],
  styles: [`
    .admin-input {
      width: 100%;
      min-width: 90px;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      background: #fff;
      font-size: 13px;
      color: #0b1d3a;
      outline: none;
    }
    :host-context(.dark) .admin-input {
      background: #1e293b;
      border-color: #334155;
      color: #e2e8f0;
    }
    .admin-cell-sub { color: #64748b; font-size: 11px; margin-top: 4px; }
  `],
})
export class AdminCoinsPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);

  public rows: AdminCoinPackRow[] = [];
  public busy = true;

  /** Per-pack editable form state, keyed by pack id. */
  public form: Record<string, { salePriceEur: number | null; saleStripePriceId: string; activeUntil: string }> = {
    small: { salePriceEur: null, saleStripePriceId: '', activeUntil: '' },
    medium: { salePriceEur: null, saleStripePriceId: '', activeUntil: '' },
    large: { salePriceEur: null, saleStripePriceId: '', activeUntil: '' },
  };

  public ngOnInit(): void {
    defer(async () => this.load());
  }

  protected async onSet(row: AdminCoinPackRow): Promise<void> {
    const f = this.form[row.id];
    if (f.salePriceEur == null || f.salePriceEur <= 0) {
      await this.alert.show({
        header: 'Falta el precio',
        message: 'Introduce un precio de oferta mayor que 0.',
        buttons: ['OK'],
      });
      return;
    }
    try {
      await this.loading.wrap(
        this.admin.setCoinPackPromo(row.id, {
          salePriceEur: f.salePriceEur,
          saleStripePriceId: f.saleStripePriceId?.trim() || undefined,
          activeUntil: f.activeUntil || undefined,
        }),
        'Guardando…',
      );
      await this.toast.show('Oferta activada', 'success');
      await this.load();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async onClear(row: AdminCoinPackRow): Promise<void> {
    const ok = await this.alert.confirm(
      'Quitar oferta',
      `¿Quitar la oferta del pack ${row.id}? Volverá a su precio base.`,
    );
    if (!ok) return;
    try {
      await this.loading.wrap(this.admin.clearCoinPackPromo(row.id), 'Quitando…');
      await this.toast.show('Oferta quitada', 'success');
      await this.load();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected trackById(_idx: number, row: AdminCoinPackRow): string {
    return row.id;
  }

  private async load(): Promise<void> {
    this.busy = true;
    try {
      this.rows = await this.admin.coinPacks();
      // Pre-fill the editable inputs from the current promo state.
      for (const row of this.rows) {
        this.form[row.id] = {
          salePriceEur: row.salePriceEur ?? null,
          saleStripePriceId: row.saleStripePriceId ?? '',
          activeUntil: row.activeUntil ? row.activeUntil.slice(0, 16) : '',
        };
      }
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
    }
  }
}
