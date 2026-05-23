import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AdminApi, AdminLeagueRow } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';

@Component({
  selector: 'app-admin-scoring',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Scoring"
      subtitle="Recalcula puntos de una liga. Útil tras cambiar reglas o corregir un bug de scoring.">
    </app-admin-page-header>

    <div class="admin-card admin-pad">
      <!-- Search bar -->
      <div class="search-row">
        <ion-icon name="search-outline" class="search-icon"></ion-icon>
        <input
          type="text"
          [(ngModel)]="searchQuery"
          (input)="onSearch()"
          placeholder="Buscar liga por nombre, código, owner..."
          class="search-input" />
        @if (searchQuery) {
          <button type="button" (click)="clearSearch()" class="clear-btn">
            <ion-icon name="close-circle"></ion-icon>
          </button>
        }
      </div>

      <!-- Filtered results -->
      @if (filtered.length > 0) {
        <div class="league-list">
          @for (l of filtered; track l.id) {
            <button
              type="button"
              class="league-row"
              [class.league-row--selected]="selectedLeagueId === l.id"
              (click)="selectLeague(l)">
              <div class="league-row__main">
                <span class="league-row__name">{{ l.name }}</span>
                <span class="league-row__tier tier-{{ l.tier }}">{{ l.tier | uppercase }}</span>
              </div>
              <div class="league-row__meta">
                <span>{{ l.memberCount }} miembros</span>
                <span class="league-row__sep">·</span>
                <span class="league-row__code">{{ l.inviteCode }}</span>
                @if (l.ownerEmail) {
                  <span class="league-row__sep">·</span>
                  <span>{{ l.ownerEmail }}</span>
                }
              </div>
            </button>
          }
        </div>
      } @else if (searchQuery && !isLoading) {
        <p class="no-results">Sin resultados para "{{ searchQuery }}"</p>
      }

      <!-- Action -->
      @if (selectedLeague) {
        <div class="action-bar">
          <div class="action-bar__label">
            <strong>{{ selectedLeague.name }}</strong>
            <span class="league-row__tier tier-{{ selectedLeague.tier }}">{{ selectedLeague.tier | uppercase }}</span>
            <span class="action-bar__code">{{ selectedLeague.inviteCode }}</span>
          </div>
          <button
            type="button"
            class="admin-btn admin-btn--primary"
            [disabled]="running"
            (click)="onRecompute()">
            <ion-icon name="refresh-outline" [class.admin-spin]="running"></ion-icon>
            {{ running ? 'Recalculando...' : 'Recalcular puntuación' }}
          </button>
        </div>
      }

      @if (lastResult) {
        <p class="admin-status">
          <ion-icon name="checkmark-circle" class="admin-status__ok"></ion-icon>
          Recalculadas <strong>{{ lastResult.recomputed }}</strong> predicciones
          en {{ lastResult.leagueName }}.
        </p>
      }
    </div>
  `,
  styles: [`
    .admin-card {
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
    }
    :host-context(.dark) .admin-card { background: #1e293b; }
    .admin-pad { padding: 18px; }

    .search-row {
      position: relative;
      display: flex;
      align-items: center;
      margin-bottom: 12px;
    }
    .search-icon {
      position: absolute;
      left: 12px;
      font-size: 18px;
      color: #94a3b8;
      pointer-events: none;
    }
    .search-input {
      width: 100%;
      padding: 12px 40px 12px 38px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      font-size: 14px;
      font-weight: 600;
      color: #0b1d3a;
      outline: none;
    }
    .search-input:focus { border-color: #f4c95d; box-shadow: 0 0 0 3px rgba(244,201,93,0.2); }
    :host-context(.dark) .search-input { background: #0f172a; border-color: #334155; color: #e2e8f0; }
    .clear-btn {
      position: absolute; right: 10px;
      background: none; border: none; color: #94a3b8; font-size: 20px; cursor: pointer;
    }

    .league-list {
      max-height: 320px;
      overflow-y: auto;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      margin-bottom: 14px;
    }
    :host-context(.dark) .league-list { border-color: #334155; }

    .league-row {
      display: block;
      width: 100%;
      text-align: left;
      padding: 10px 14px;
      border: none;
      background: transparent;
      cursor: pointer;
      border-bottom: 1px solid #f1f5f9;
      transition: background 120ms;
    }
    .league-row:last-child { border-bottom: none; }
    .league-row:hover { background: #f8fafc; }
    :host-context(.dark) .league-row { border-bottom-color: #1e293b; }
    :host-context(.dark) .league-row:hover { background: #0f172a; }
    .league-row--selected { background: #fef3c7 !important; }
    :host-context(.dark) .league-row--selected { background: #422006 !important; }

    .league-row__main { display: flex; align-items: center; gap: 8px; }
    .league-row__name { font-weight: 700; font-size: 14px; color: #0b1d3a; }
    :host-context(.dark) .league-row__name { color: #f1f5f9; }
    .league-row__tier {
      font-size: 10px; font-weight: 800; text-transform: uppercase;
      padding: 2px 6px; border-radius: 6px; letter-spacing: 0.05em;
    }
    .tier-free { background: #e2e8f0; color: #475569; }
    .tier-pro { background: #dbeafe; color: #1d4ed8; }
    .tier-platinum { background: #fef3c7; color: #92400e; }

    .league-row__meta { font-size: 12px; color: #94a3b8; margin-top: 2px; }
    .league-row__sep { margin: 0 4px; }
    .league-row__code { font-family: monospace; letter-spacing: 0.15em; }

    .no-results { color: #94a3b8; font-size: 13px; text-align: center; padding: 16px 0; }

    .action-bar {
      display: flex; align-items: center; justify-content: space-between;
      gap: 12px; flex-wrap: wrap;
      padding: 14px 16px;
      border-radius: 12px;
      background: #f8fafc;
      margin-bottom: 12px;
    }
    :host-context(.dark) .action-bar { background: #0f172a; }
    .action-bar__label { display: flex; align-items: center; gap: 8px; font-size: 14px; }
    .action-bar__code { font-family: monospace; font-size: 12px; color: #94a3b8; }

    .admin-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 10px 16px; border-radius: 10px;
      font-weight: 800; font-size: 13px; cursor: pointer; border: none;
    }
    .admin-btn[disabled] { opacity: 0.6; cursor: not-allowed; }
    .admin-btn--primary {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
    }

    .admin-status {
      display: flex; align-items: center; gap: 8px;
      margin-top: 12px; color: #15803d; font-size: 14px;
    }
    .admin-status__ok { font-size: 18px; }

    .admin-spin { animation: admin-spin 800ms linear infinite; }
    @keyframes admin-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  `],
})
export class AdminScoringPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);

  public allLeagues: AdminLeagueRow[] = [];
  public filtered: AdminLeagueRow[] = [];
  public searchQuery = '';
  public selectedLeagueId = '';
  public selectedLeague: AdminLeagueRow | null = null;
  public running = false;
  public isLoading = true;
  public lastResult: { recomputed: number; leagueName: string } | null = null;

  public ngOnInit(): void {
    defer(async () => this.loadLeagues());
  }

  protected onSearch(): void {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) {
      this.filtered = this.allLeagues;
      return;
    }
    this.filtered = this.allLeagues.filter((l) =>
      l.name.toLowerCase().includes(q) ||
      l.inviteCode.toLowerCase().includes(q) ||
      (l.ownerEmail || '').toLowerCase().includes(q) ||
      l.tier.toLowerCase().includes(q),
    );
    this.cdr.markForCheck();
  }

  protected clearSearch(): void {
    this.searchQuery = '';
    this.filtered = this.allLeagues;
    this.cdr.markForCheck();
  }

  protected selectLeague(league: AdminLeagueRow): void {
    this.selectedLeagueId = league.id;
    this.selectedLeague = league;
    this.lastResult = null;
    this.cdr.markForCheck();
  }

  protected async onRecompute(): Promise<void> {
    if (!this.selectedLeague) return;
    const ok = await this.alert.confirm(
      'Recalcular liga',
      `Recalcular todos los pronósticos de "${this.selectedLeague.name}" (${this.selectedLeague.inviteCode})?`,
    );
    if (!ok) return;
    this.running = true;
    this.cdr.markForCheck();
    try {
      const res = await this.admin.recomputeScoring(this.selectedLeagueId);
      this.lastResult = {
        recomputed: res.recomputed,
        leagueName: this.selectedLeague.name,
      };
      await this.toast.show(`Recalculadas ${res.recomputed} predicciones`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.running = false;
      this.cdr.markForCheck();
    }
  }

  private async loadLeagues(): Promise<void> {
    this.isLoading = true;
    try {
      const data = await this.admin.leagues({ page: 0, size: 500 });
      this.allLeagues = data.rows;
      this.filtered = data.rows;
    } catch {
      this.allLeagues = [];
      this.filtered = [];
    } finally {
      this.isLoading = false;
      this.cdr.markForCheck();
    }
  }
}
