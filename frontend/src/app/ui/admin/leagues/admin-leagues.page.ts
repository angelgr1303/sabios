import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AdminApi, AdminLeagueRow, AdminPage } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { competitionLabel } from '@app/ui/admin/shared/competition-label';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';

type TierFilter = '' | 'free' | 'pro' | 'platinum';

/**
 * Admin Ligas. Search + tier filter + tier-flip popover + force-delete.
 */
@Component({
  selector: 'app-admin-leagues',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Ligas"
      subtitle="Filtra, cambia tier o borra ligas. Force-delete elimina memberships y predicciones.">
    </app-admin-page-header>

    <div class="admin-toolbar">
      <div class="admin-search">
        <ion-icon name="search-outline"></ion-icon>
        <input
          type="search"
          placeholder="Buscar por nombre o email del owner…"
          [(ngModel)]="query"
          (keydown.enter)="onSearch()" />
      </div>

      <select [(ngModel)]="tier" (ngModelChange)="onSearch()" class="admin-select">
        <option value="">Todos los tiers</option>
        <option value="free">Free</option>
        <option value="pro">PRO</option>
        <option value="platinum">PLATINUM</option>
      </select>

      <button type="button" class="admin-btn admin-btn--primary" (click)="onSearch()">
        Buscar
      </button>
    </div>

    <div class="admin-card admin-table-wrap">
      <div *ngIf="busy" class="admin-empty">Cargando…</div>
      <table *ngIf="!busy && data" class="admin-table">
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Tier</th>
            <th>Competición</th>
            <th>Coins</th>
            <th>Owner</th>
            <th>Miembros</th>
            <th>Invite</th>
            <th>Alta</th>
            <th class="admin-table__actions">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngIf="data.rows.length === 0">
            <td colspan="9" class="admin-empty">Sin resultados.</td>
          </tr>
          <tr *ngFor="let row of data.rows; trackBy: trackById">
            <td>
              <div class="admin-cell-stack">
                <span class="admin-cell-title">
                  <span *ngIf="row.crestEmoji" class="admin-crest">{{ row.crestEmoji }}</span>
                  {{ row.name }}
                </span>
                <span class="admin-cell-sub admin-mono">{{ row.id.slice(0, 8) }}</span>
              </div>
            </td>
            <td>
              <span class="admin-badge"
                    [class.admin-badge--muted]="row.tier === 'free'"
                    [class.admin-badge--gold]="row.tier === 'pro'"
                    [class.admin-badge--purple]="row.tier === 'platinum'">
                {{ row.tier | uppercase }}
              </span>
            </td>
            <td>
              <span class="admin-badge"
                    [class.admin-badge--gold]="(row.competitionCode || 'WC') === 'WC'"
                    [class.admin-badge--red]="row.competitionCode === 'PD'"
                    [class.admin-badge--blue]="row.competitionCode === 'CL'">
                {{ competitionLabel(row.competitionCode) }}
              </span>
            </td>
            <td>
              <span class="admin-badge"
                    [class.admin-badge--green]="row.coinsEnabled"
                    [class.admin-badge--muted]="!row.coinsEnabled">
                @if (row.coinsEnabled) {
                  <ion-icon name="sabicoin" style="width:14px;height:14px;vertical-align:-2px;"></ion-icon> ON
                } @else {
                  OFF
                }
              </span>
            </td>
            <td>
              <div class="admin-cell-stack">
                <span>{{ row.ownerEmail || '(desconocido)' }}</span>
                <span class="admin-cell-sub admin-mono">{{ row.ownerUserId.slice(0, 8) }}</span>
              </div>
            </td>
            <td>{{ row.memberCount }} / {{ row.maxMembers === -1 ? '∞' : row.maxMembers }}</td>
            <td class="admin-mono">{{ row.inviteCode }}</td>
            <td>{{ row.createdAt | date:'short' }}</td>
            <td class="admin-table__actions">
              <div class="admin-popover">
                <button
                  type="button"
                  class="admin-btn admin-btn--ghost"
                  (click)="togglePopover(row.id)">
                  <ion-icon name="swap-horizontal-outline"></ion-icon>
                  Tier
                </button>
                <div class="admin-popover__menu" *ngIf="openPopover === row.id">
                  <button (click)="setTier(row, 'free')">Free</button>
                  <button (click)="setTier(row, 'pro')">PRO</button>
                  <button (click)="setTier(row, 'platinum')">PLATINUM</button>
                </div>
              </div>
              <button
                type="button"
                class="admin-btn admin-btn--danger"
                title="Borrar liga (force-delete)"
                (click)="onForceDelete(row)">
                <ion-icon name="trash-outline"></ion-icon>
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
    .admin-cell-title { font-weight: 600; color: #0b1d3a; display: inline-flex; align-items: center; gap: 6px; }
    :host-context(.dark) .admin-cell-title { color: #e2e8f0; }
    .admin-cell-sub { color: #64748b; font-size: 11px; }
    .admin-crest { font-size: 16px; }

    .admin-popover { position: relative; display: inline-block; }
    .admin-popover__menu {
      position: absolute;
      top: calc(100% + 4px);
      right: 0;
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      box-shadow: 0 10px 24px rgba(15, 23, 42, 0.18);
      padding: 6px;
      z-index: 10;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 130px;
    }
    :host-context(.dark) .admin-popover__menu {
      background: #1e293b;
      border-color: #334155;
    }
    .admin-popover__menu button {
      padding: 8px 10px;
      border-radius: 6px;
      text-align: left;
      font-weight: 600;
      font-size: 13px;
      color: #0b1d3a;
      cursor: pointer;
    }
    .admin-popover__menu button:hover { background: rgba(15, 23, 42, 0.06); }
    :host-context(.dark) .admin-popover__menu button { color: #e2e8f0; }
    :host-context(.dark) .admin-popover__menu button:hover { background: rgba(255, 255, 255, 0.06); }
  `],
})
export class AdminLeaguesPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);

  public query = '';
  public tier: TierFilter = '';
  public page = 0;
  public size = 25;
  public data: AdminPage<AdminLeagueRow> | null = null;
  public busy = true;
  public openPopover: string | null = null;

  protected readonly competitionLabel = competitionLabel;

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

  protected togglePopover(id: string): void {
    this.openPopover = this.openPopover === id ? null : id;
  }

  protected async setTier(row: AdminLeagueRow, tier: 'free' | 'pro' | 'platinum'): Promise<void> {
    this.openPopover = null;
    if (row.tier === tier) {
      await this.toast.show(`Ya está en ${tier.toUpperCase()}`, 'success');
      return;
    }
    const ok = await this.alert.confirm(
      'Cambiar tier',
      `Cambiar la liga "${row.name}" de ${row.tier.toUpperCase()} a ${tier.toUpperCase()}? Esto NO cobra a nadie.`,
    );
    if (!ok) return;
    try {
      await this.loading.wrap(this.admin.setLeagueTier(row.id, tier), 'Actualizando…');
      await this.toast.show('Tier actualizado', 'success');
      await this.load();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async onForceDelete(row: AdminLeagueRow): Promise<void> {
    const ok = await this.alert.confirm(
      'Borrar liga',
      `Force-delete eliminará la liga "${row.name}" y todas sus predicciones / memberships. Es irreversible. ¿Continuar?`,
    );
    if (!ok) return;
    try {
      await this.loading.wrap(this.admin.forceDeleteLeague(row.id), 'Borrando…');
      await this.toast.show('Liga eliminada', 'success');
      await this.load();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected trackById(_idx: number, row: AdminLeagueRow): string {
    return row.id;
  }

  private async load(): Promise<void> {
    this.busy = true;
    try {
      this.data = await this.admin.leagues({
        q: this.query.trim(),
        tier: this.tier || undefined,
        page: this.page,
        size: this.size,
      });
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
    }
  }
}
