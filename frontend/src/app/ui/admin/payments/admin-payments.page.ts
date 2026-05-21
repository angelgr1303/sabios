import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AdminApi, AdminCheckoutSessionRow, AdminPage } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';

/**
 * Admin Pagos. Lists Stripe sessions; allows force-completing one that
 * never got the webhook ping.
 */
@Component({
  selector: 'app-admin-payments',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Pagos"
      subtitle="Stripe checkout sessions. Usa la opción 'completar' con cuidado.">
    </app-admin-page-header>

    <div class="admin-toolbar">
      <select [(ngModel)]="status" (ngModelChange)="onSearch()" class="admin-select">
        <option value="">Todos los estados</option>
        <option value="pending">Pendiente</option>
        <option value="completed">Completado</option>
        <option value="expired">Expirado</option>
        <option value="failed">Fallido</option>
      </select>
      <button type="button" class="admin-btn admin-btn--primary" (click)="onSearch()">
        Refrescar
      </button>
    </div>

    <div class="admin-card admin-table-wrap">
      <div *ngIf="busy" class="admin-empty">Cargando…</div>
      <table *ngIf="!busy && data" class="admin-table">
        <thead>
          <tr>
            <th>Stripe session</th>
            <th>Liga</th>
            <th>Usuario</th>
            <th>Estado</th>
            <th>Creado</th>
            <th>Completado</th>
            <th class="admin-table__actions">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngIf="data.rows.length === 0">
            <td colspan="7" class="admin-empty">Sin resultados.</td>
          </tr>
          <tr *ngFor="let row of data.rows; trackBy: trackById">
            <td class="admin-mono">{{ row.stripeSessionId.slice(0, 14) }}…</td>
            <td>
              <div class="admin-cell-stack">
                <span>{{ row.leagueName }}</span>
                <span class="admin-cell-sub admin-mono">{{ row.leagueId.slice(0, 8) }}</span>
              </div>
            </td>
            <td>{{ row.userEmail }}</td>
            <td>
              <span class="admin-badge"
                    [class.admin-badge--muted]="row.status === 'pending'"
                    [class.admin-badge--green]="row.status === 'completed'"
                    [class.admin-badge--red]="row.status === 'expired' || row.status === 'failed'">
                {{ row.status }}
              </span>
            </td>
            <td>{{ row.createdAt | date:'short' }}</td>
            <td>{{ row.completedAt ? (row.completedAt | date:'short') : '—' }}</td>
            <td class="admin-table__actions">
              <button
                type="button"
                class="admin-btn admin-btn--danger"
                [disabled]="row.status === 'completed'"
                title="Marcar como completado (úsa con cuidado)"
                (click)="onMarkCompleted(row)">
                <ion-icon name="checkmark-done-outline"></ion-icon>
                Completar
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <div *ngIf="data" class="admin-pagination">
        <button
          type="button"
          class="admin-btn admin-btn--ghost"
          [disabled]="page <= 0"
          (click)="goPage(page - 1)">
          ← Anterior
        </button>
        <span>Página {{ page + 1 }} · {{ data.total }} resultados</span>
        <button
          type="button"
          class="admin-btn admin-btn--ghost"
          [disabled]="(page + 1) * size >= data.total"
          (click)="goPage(page + 1)">
          Siguiente →
        </button>
      </div>
    </div>
  `,
  styleUrls: ['../shared/admin-table.styles.css'],
  styles: [`
    .admin-select {
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #fff;
      font-size: 14px;
      font-weight: 600;
      color: #0b1d3a;
      outline: none;
    }
    :host-context(.dark) .admin-select {
      background: #1e293b;
      border-color: #334155;
      color: #e2e8f0;
    }
    .admin-cell-stack { display: flex; flex-direction: column; gap: 2px; }
    .admin-cell-sub { color: #64748b; font-size: 11px; }
  `],
})
export class AdminPaymentsPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);

  public status: '' | 'pending' | 'completed' | 'expired' | 'failed' = '';
  public page = 0;
  public size = 25;
  public data: AdminPage<AdminCheckoutSessionRow> | null = null;
  public busy = true;

  public ngOnInit(): void {
    defer(async () => this.load());
  }

  protected onSearch(): void {
    this.page = 0;
    defer(async () => this.load());
  }

  protected goPage(p: number): void {
    this.page = Math.max(0, p);
    defer(async () => this.load());
  }

  protected async onMarkCompleted(row: AdminCheckoutSessionRow): Promise<void> {
    const ok = await this.alert.confirm(
      'Forzar completado',
      `¿Marcar la sesión Stripe ${row.stripeSessionId} como completada? Esto upgradeará la liga ${row.leagueName} a PRO. Sólo úsa esto si Stripe confirmó el pago pero el webhook nunca llegó.`,
    );
    if (!ok) return;
    try {
      await this.loading.wrap(this.admin.forceCompleteCheckout(row.id), 'Completando…');
      await this.toast.show('Checkout completado', 'success');
      await this.load();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected trackById(_idx: number, row: AdminCheckoutSessionRow): string {
    return row.id;
  }

  private async load(): Promise<void> {
    this.busy = true;
    try {
      this.data = await this.admin.payments({
        status: this.status || undefined,
        page: this.page,
        size: this.size,
      });
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
    }
  }
}
