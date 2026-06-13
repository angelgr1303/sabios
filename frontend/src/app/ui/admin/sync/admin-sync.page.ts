import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { AdminApi, AdminSyncStatus } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { competitionLabel } from '@app/ui/admin/shared/competition-label';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';

/**
 * Admin Sync. Fires a manual football-data refresh and reports the last
 * timestamp returned by the backend.
 */
@Component({
  selector: 'app-admin-sync',
  standalone: true,
  imports: [CommonModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Sync de torneos"
      subtitle="Dispara una llamada manual al football-data ingest. El scheduler corre cada 5 minutos.">
    </app-admin-page-header>

    <div class="admin-grid-2">
      <div class="admin-card admin-pad">
        <h2 class="admin-card__title">Sync manual</h2>
        <p class="admin-card__desc">
          Reintenta tournament + teams + matches + scorers para la competición
          elegida. Tarda unos segundos según el rate limit del proveedor.
        </p>
        <div class="sync-btn-row">
          <button
            type="button"
            class="admin-btn admin-btn--primary admin-btn--lg"
            *ngFor="let c of competitions"
            (click)="onTrigger(c.code)"
            [disabled]="syncing">
            <ion-icon name="sync-outline" [class.admin-spin]="syncingCode === c.code"></ion-icon>
            {{ syncingCode === c.code ? 'Sincronizando…' : c.label + ' (' + c.code + ')' }}
          </button>
        </div>
      </div>

      <div class="admin-card admin-pad">
        <h2 class="admin-card__title">Estado</h2>
        <p class="admin-status">
          <ion-icon name="time-outline"></ion-icon>
          Último sync:
          <strong>
            {{ status && status.lastSyncAt
                ? (status.lastSyncAt | date:'short')
                : 'Nunca desde el último arranque' }}
          </strong>
        </p>
        <p class="admin-status" *ngIf="status && status.lastCompetitionCode">
          <ion-icon name="flag-outline"></ion-icon>
          Competición: <strong>{{ competitionLabel(status.lastCompetitionCode) }} ({{ status.lastCompetitionCode }})</strong>
        </p>
        <p class="admin-card__desc" *ngIf="!status || !status.lastSyncAt">
          Pulsa "Disparar sync ahora" para forzar una actualización.
        </p>
      </div>
    </div>
  `,
  styles: [`
    .admin-grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    @media (max-width: 800px) { .admin-grid-2 { grid-template-columns: 1fr; } }

    .admin-card {
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
    }
    :host-context(.dark) .admin-card { background: #1e293b; }
    .admin-pad { padding: 18px; }
    .admin-card__title {
      font-family: var(--sabios-font-display, inherit);
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.01em;
      margin: 0 0 8px;
    }
    .admin-card__desc { color: #64748b; font-size: 13px; margin: 0 0 14px; }
    :host-context(.dark) .admin-card__desc { color: #94a3b8; }

    .admin-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      border-radius: 12px;
      font-weight: 800;
      font-size: 14px;
      cursor: pointer;
    }
    .admin-btn--lg { padding: 12px 18px; }
    .sync-btn-row { display: flex; flex-wrap: wrap; gap: 10px; }
    .admin-btn[disabled] { opacity: 0.6; cursor: not-allowed; }
    .admin-btn--primary {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
    }

    .admin-status {
      display: flex; align-items: center; gap: 8px;
      font-size: 14px; color: #0b1d3a;
      margin: 6px 0;
    }
    :host-context(.dark) .admin-status { color: #e2e8f0; }

    .admin-spin {
      animation: admin-spin 800ms linear infinite;
    }
    @keyframes admin-spin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
  `],
})
export class AdminSyncPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);

  public status: AdminSyncStatus | null = null;
  public syncing = false;
  public syncingCode: string | null = null;

  protected readonly competitionLabel = competitionLabel;

  /** Competitions the admin can sync on demand. */
  public readonly competitions: { code: string; label: string }[] = [
    { code: 'WC', label: 'Mundial' },
    { code: 'PD', label: 'LaLiga' },
    { code: 'CL', label: 'Champions' },
  ];

  public ngOnInit(): void {
    defer(async () => this.refreshStatus());
  }

  protected async onTrigger(code: string): Promise<void> {
    this.syncing = true;
    this.syncingCode = code;
    this.cdr.markForCheck();
    try {
      const result = await this.admin.triggerSyncFor(code);
      this.status = { lastSyncAt: result.syncedAt, lastCompetitionCode: result.competitionCode };
      await this.toast.show(`Sync ${code} completado`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Sync falló', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.syncing = false;
      this.syncingCode = null;
      this.cdr.markForCheck();
    }
  }

  private async refreshStatus(): Promise<void> {
    try {
      this.status = await this.admin.syncStatus();
    } catch {
      // Endpoint may be unavailable on first boot — leave status as null.
    } finally {
      this.cdr.markForCheck();
    }
  }
}
