import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AdminApi, AdminPage } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { defer } from '@domain/function/promise.helper';

interface AuditRow {
  id: string;
  action: string;
  actorUserId?: string;
  actorIp?: string;
  target?: string;
  payload?: string;
  at: string;
}

@Component({
  selector: 'app-admin-audit',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Audit log"
      subtitle="Trazabilidad de seguridad — logins, registros, acciones admin.">
    </app-admin-page-header>

    <div class="admin-card admin-pad">
      <div class="controls">
        <select [(ngModel)]="filterAction" (change)="reload()" class="admin-select">
          <option value="">Todas las acciones</option>
          <option value="LOGIN_SUCCESS">Login OK</option>
          <option value="LOGIN_FAILED">Login fallido</option>
          <option value="REGISTER">Registro</option>
          <option value="USER_ANONYMIZED">Usuario borrado</option>
        </select>
        <span class="total">{{ total }} eventos</span>
      </div>

      <div class="audit-list">
        @for (row of rows; track row.id) {
          <div class="audit-row">
            <div class="audit-row__header">
              <span class="audit-badge" [class]="'badge-' + badgeType(row.action)">
                {{ row.action }}
              </span>
              <span class="audit-time">{{ formatDate(row.at) }}</span>
            </div>
            <div class="audit-row__details">
              @if (row.actorIp) {
                <span class="audit-detail"><ion-icon name="globe-outline"></ion-icon> {{ row.actorIp }}</span>
              }
              @if (row.target) {
                <span class="audit-detail"><ion-icon name="person-outline"></ion-icon> {{ row.target }}</span>
              }
              @if (row.payload) {
                <span class="audit-detail"><ion-icon name="document-text-outline"></ion-icon> {{ row.payload }}</span>
              }
            </div>
          </div>
        } @empty {
          <p class="empty">Sin eventos.</p>
        }
      </div>

      @if (total > rows.length) {
        <button type="button" class="load-more" (click)="loadMore()">
          Cargar más ({{ rows.length }}/{{ total }})
        </button>
      }
    </div>
  `,
  styles: [`
    .admin-card { background: #fff; border-radius: 14px; box-shadow: 0 6px 18px rgba(15,23,42,0.06); }
    :host-context(.dark) .admin-card { background: #1e293b; }
    .admin-pad { padding: 18px; }

    .controls { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
    .admin-select {
      padding: 10px 12px; border-radius: 10px; border: 1px solid #e2e8f0;
      background: #fff; font-size: 14px; font-weight: 600; color: #0b1d3a;
    }
    :host-context(.dark) .admin-select { background: #0f172a; border-color: #334155; color: #e2e8f0; }
    .total { font-size: 13px; color: #94a3b8; font-weight: 600; }

    .audit-list { display: flex; flex-direction: column; gap: 6px; }
    .audit-row {
      padding: 10px 14px; border-radius: 10px;
      background: #f8fafc; border: 1px solid #e2e8f0;
    }
    :host-context(.dark) .audit-row { background: #0f172a; border-color: #334155; }
    .audit-row__header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .audit-row__details { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
    .audit-detail { display: flex; align-items: center; gap: 4px; font-size: 12px; color: #64748b; }
    :host-context(.dark) .audit-detail { color: #94a3b8; }

    .audit-badge {
      font-size: 11px; font-weight: 800; text-transform: uppercase;
      padding: 3px 8px; border-radius: 6px; letter-spacing: 0.04em;
    }
    .badge-success { background: #dcfce7; color: #15803d; }
    .badge-danger { background: #fee2e2; color: #b91c1c; }
    .badge-info { background: #dbeafe; color: #1d4ed8; }
    .badge-warning { background: #fef3c7; color: #92400e; }
    :host-context(.dark) .badge-success { background: #052e16; }
    :host-context(.dark) .badge-danger { background: #450a0a; }
    :host-context(.dark) .badge-info { background: #172554; }
    :host-context(.dark) .badge-warning { background: #422006; }

    .audit-time { font-size: 12px; color: #94a3b8; }

    .empty { text-align: center; color: #94a3b8; font-size: 13px; padding: 20px 0; }
    .load-more {
      display: block; width: 100%; margin-top: 12px;
      padding: 10px; border-radius: 10px; border: 1px dashed #cbd5e1;
      background: transparent; color: #64748b; font-weight: 600; font-size: 13px; cursor: pointer;
    }
    .load-more:hover { background: #f8fafc; }
    :host-context(.dark) .load-more { border-color: #334155; color: #94a3b8; }
    :host-context(.dark) .load-more:hover { background: #0f172a; }
  `],
})
export class AdminAuditPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);

  public rows: AuditRow[] = [];
  public total = 0;
  public filterAction = '';
  private page = 0;
  private readonly size = 30;

  public ngOnInit(): void {
    defer(async () => this.reload());
  }

  protected async reload(): Promise<void> {
    this.page = 0;
    this.rows = [];
    await this.fetchPage();
  }

  protected async loadMore(): Promise<void> {
    this.page++;
    await this.fetchPage();
  }

  private async fetchPage(): Promise<void> {
    try {
      const params: Record<string, unknown> = { page: this.page, size: this.size };
      if (this.filterAction) params['action'] = this.filterAction;
      const data = await this.admin.auditLog(params as { page?: number; size?: number });
      if (this.page === 0) {
        this.rows = data.rows as unknown as AuditRow[];
      } else {
        this.rows = [...this.rows, ...(data.rows as unknown as AuditRow[])];
      }
      this.total = data.total;
    } catch {
      // silent
    }
    this.cdr.markForCheck();
  }

  protected badgeType(action: string): string {
    if (action.includes('SUCCESS') || action === 'REGISTER') return 'success';
    if (action.includes('FAILED') || action.includes('LOCKED')) return 'danger';
    if (action.includes('ANONYMIZED') || action.includes('DELETE')) return 'warning';
    return 'info';
  }

  protected formatDate(iso: string): string {
    try {
      return new Date(iso).toLocaleString('es-ES', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
      });
    } catch { return iso; }
  }
}
