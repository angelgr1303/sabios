import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { AdminApi, AdminStats } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { defer } from '@domain/function/promise.helper';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';

/**
 * Admin Dashboard. Four-column KPI grid on desktop, two on phones.
 */
@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Dashboard"
      subtitle="Vista panorámica de Sabios.">
      <button
        type="button"
        class="admin-btn admin-btn--ghost"
        (click)="onRefresh()">
        <ion-icon name="refresh-outline"></ion-icon>
        <span>Refrescar</span>
      </button>
    </app-admin-page-header>

    <div *ngIf="busy" class="admin-card admin-empty">Cargando KPIs…</div>

    <ng-container *ngIf="stats as s">
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-card__icon kpi-card__icon--blue">
            <ion-icon name="people-outline"></ion-icon>
          </div>
          <div class="kpi-card__value">{{ s.totalUsers | number }}</div>
          <div class="kpi-card__label">Usuarios activos</div>
          <div class="kpi-card__delta">
            +{{ s.last7DaysSignups | number }} en 7 días · {{ s.deletedUsers }} borrados
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card__icon kpi-card__icon--green">
            <ion-icon name="checkmark-circle-outline"></ion-icon>
          </div>
          <div class="kpi-card__value">{{ s.verifiedUsers | number }}</div>
          <div class="kpi-card__label">Verificados</div>
          <div class="kpi-card__delta kpi-card__delta--muted">
            {{ verifiedRatio(s) }}% del total
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card__icon kpi-card__icon--gold">
            <ion-icon name="diamond-outline"></ion-icon>
          </div>
          <div class="kpi-card__value">{{ s.paidUsers | number }}</div>
          <div class="kpi-card__label">Usuarios de pago</div>
          <div class="kpi-card__delta">
            +{{ s.last7DaysPaidConversions | number }} conversiones (7d)
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card__icon kpi-card__icon--purple">
            <ion-icon name="cash-outline"></ion-icon>
          </div>
          <div class="kpi-card__value">{{ (s.totalRevenueCents / 100) | number:'1.2-2' }} €</div>
          <div class="kpi-card__label">Ingresos Stripe (estimado)</div>
          <div class="kpi-card__delta kpi-card__delta--muted">
            Bruto, antes de comisiones
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card__icon kpi-card__icon--blue">
            <ion-icon name="trophy-outline"></ion-icon>
          </div>
          <div class="kpi-card__value">{{ s.totalLeagues | number }}</div>
          <div class="kpi-card__label">Ligas totales</div>
          <div class="kpi-card__delta kpi-card__delta--muted">
            free {{ s.freeLeagues }} · pro {{ s.proLeagues }} · platinum {{ s.platinumLeagues }}
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card__icon kpi-card__icon--green">
            <ion-icon name="trending-up-outline"></ion-icon>
          </div>
          <div class="kpi-card__value">{{ s.proLeagues + s.platinumLeagues | number }}</div>
          <div class="kpi-card__label">Ligas premium</div>
          <div class="kpi-card__delta kpi-card__delta--muted">
            {{ premiumRatio(s) }}% de ligas
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card__icon kpi-card__icon--purple">
            <ion-icon name="bar-chart-outline"></ion-icon>
          </div>
          <div class="kpi-card__value">{{ s.totalPredictions | number }}</div>
          <div class="kpi-card__label">Predicciones</div>
          <div class="kpi-card__delta kpi-card__delta--muted">
            En todas las ligas
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card__icon kpi-card__icon--gold">
            <ion-icon name="receipt-outline"></ion-icon>
          </div>
          <div class="kpi-card__value">{{ s.completedCheckouts | number }} / {{ s.totalCheckouts | number }}</div>
          <div class="kpi-card__label">Stripe checkouts</div>
          <div class="kpi-card__delta kpi-card__delta--muted">
            Completados / totales
          </div>
        </div>
      </section>
    </ng-container>
  `,
  styles: [`
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
    @media (max-width: 1100px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 520px)  { .kpi-grid { grid-template-columns: 1fr; } }

    .kpi-card {
      background: #fff;
      border-radius: 16px;
      padding: 18px;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
      display: flex; flex-direction: column; gap: 8px;
      position: relative;
      overflow: hidden;
    }
    :host-context(.dark) .kpi-card {
      background: #1e293b;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3);
    }
    .kpi-card__icon {
      position: absolute;
      top: 14px; right: 14px;
      width: 36px; height: 36px;
      border-radius: 10px;
      display: flex; align-items: center; justify-content: center;
      font-size: 18px;
    }
    .kpi-card__icon--blue   { background: rgba(56, 100, 222, 0.12); color: #3864de; }
    .kpi-card__icon--green  { background: rgba(34, 197, 94, 0.12);  color: #15803d; }
    .kpi-card__icon--gold   { background: rgba(244, 201, 93, 0.18); color: #b58000; }
    .kpi-card__icon--purple { background: rgba(168, 85, 247, 0.14); color: #7e22ce; }

    .kpi-card__value {
      font-family: var(--sabios-font-display, inherit);
      font-weight: 800;
      font-size: 28px;
      letter-spacing: -0.02em;
      color: #0b1d3a;
    }
    :host-context(.dark) .kpi-card__value { color: #e2e8f0; }

    .kpi-card__label {
      font-size: 13px;
      color: #64748b;
      font-weight: 600;
    }
    .kpi-card__delta {
      font-size: 12px;
      font-weight: 600;
      color: #15803d;
    }
    .kpi-card__delta--muted { color: #94a3b8; font-weight: 500; }

    .admin-card {
      background: #fff;
      border-radius: 14px;
      padding: 18px;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
    }
    :host-context(.dark) .admin-card { background: #1e293b; }
    .admin-empty { color: #64748b; text-align: center; }

    .admin-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 14px;
      border-radius: 10px;
      font-weight: 700;
      font-size: 13px;
      transition: all 160ms;
      cursor: pointer;
    }
    .admin-btn--ghost {
      background: rgba(15, 23, 42, 0.06);
      color: #0b1d3a;
    }
    .admin-btn--ghost:hover { background: rgba(15, 23, 42, 0.12); }
    :host-context(.dark) .admin-btn--ghost {
      background: rgba(255, 255, 255, 0.08);
      color: #e2e8f0;
    }
  `],
})
export class AdminDashboardPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);

  public stats: AdminStats | null = null;
  public busy = true;

  public ngOnInit(): void {
    defer(async () => this.load());
  }

  protected async onRefresh(): Promise<void> {
    await this.load();
  }

  private async load(): Promise<void> {
    this.busy = true;
    try {
      this.stats = await this.admin.stats();
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
    }
  }

  protected verifiedRatio(s: AdminStats): number {
    return s.totalUsers > 0 ? Math.round((s.verifiedUsers / s.totalUsers) * 100) : 0;
  }

  protected premiumRatio(s: AdminStats): number {
    const premium = s.proLeagues + s.platinumLeagues;
    return s.totalLeagues > 0 ? Math.round((premium / s.totalLeagues) * 100) : 0;
  }
}
