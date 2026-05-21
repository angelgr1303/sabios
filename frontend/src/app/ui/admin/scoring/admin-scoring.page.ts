import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AdminApi, AdminLeagueRow } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';

/**
 * Admin Scoring. Picks a league and re-runs the match_exact scoring pass.
 */
@Component({
  selector: 'app-admin-scoring',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Scoring"
      subtitle="Recalcula puntos de una liga. Útil tras cambiar reglas o tras backfill.">
    </app-admin-page-header>

    <div class="admin-card admin-pad">
      <h2 class="admin-card__title">Recalcular liga</h2>
      <p class="admin-card__desc">
        Sólo recalcula tipos {{ '{' }}match_exact{{ '}' }} ahora — los pronósticos del torneo
        (winner / top scorer / group winner) se gestionarán en otra acción
        cuando se haya wired al bus.
      </p>

      <div class="admin-row">
        <label for="league">Liga</label>
        <select id="league" [(ngModel)]="selectedLeagueId" class="admin-select">
          <option value="">— Selecciona una liga —</option>
          <option *ngFor="let l of leagues" [value]="l.id">
            {{ l.name }} · {{ l.tier | uppercase }} · {{ l.memberCount }} miembros
          </option>
        </select>

        <button
          type="button"
          class="admin-btn admin-btn--primary"
          [disabled]="!selectedLeagueId || running"
          (click)="onRecompute()">
          <ion-icon name="refresh-outline" [class.admin-spin]="running"></ion-icon>
          {{ running ? 'Recalculando…' : 'Recalcular puntuación' }}
        </button>
      </div>

      <p *ngIf="lastResult" class="admin-status">
        <ion-icon name="checkmark-circle" class="admin-status__ok"></ion-icon>
        Recalculadas <strong>{{ lastResult.recomputed }}</strong> predicciones
        en {{ lastResult.leagueName }}.
      </p>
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
    .admin-card__title {
      font-family: var(--sabios-font-display, inherit);
      font-size: 18px; font-weight: 800; letter-spacing: -0.01em;
      margin: 0 0 6px;
    }
    .admin-card__desc { color: #64748b; font-size: 13px; margin: 0 0 16px; }
    :host-context(.dark) .admin-card__desc { color: #94a3b8; }

    .admin-row {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    .admin-row label {
      font-weight: 700;
      font-size: 13px;
      color: #0b1d3a;
    }
    :host-context(.dark) .admin-row label { color: #e2e8f0; }

    .admin-select {
      flex: 1;
      min-width: 240px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #fff;
      font-size: 14px;
      font-weight: 600;
      color: #0b1d3a;
      outline: none;
    }
    :host-context(.dark) .admin-select { background: #0f172a; border-color: #334155; color: #e2e8f0; }

    .admin-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 10px 14px;
      border-radius: 10px;
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
    }
    .admin-btn[disabled] { opacity: 0.6; cursor: not-allowed; }
    .admin-btn--primary {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
    }

    .admin-status {
      display: flex; align-items: center; gap: 8px;
      margin-top: 16px;
      color: #15803d;
      font-size: 14px;
    }
    .admin-status__ok { font-size: 18px; }

    .admin-spin { animation: admin-spin 800ms linear infinite; }
    @keyframes admin-spin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
  `],
})
export class AdminScoringPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);

  public leagues: AdminLeagueRow[] = [];
  public selectedLeagueId = '';
  public running = false;
  public lastResult: { recomputed: number; leagueName: string } | null = null;

  public ngOnInit(): void {
    defer(async () => this.loadLeagues());
  }

  protected async onRecompute(): Promise<void> {
    if (!this.selectedLeagueId) return;
    const league = this.leagues.find((l) => l.id === this.selectedLeagueId);
    const ok = await this.alert.confirm(
      'Recalcular liga',
      `¿Recalcular todos los pronósticos match_exact de "${league?.name ?? this.selectedLeagueId}"?`,
    );
    if (!ok) return;
    this.running = true;
    try {
      const res = await this.admin.recomputeScoring(this.selectedLeagueId);
      this.lastResult = {
        recomputed: res.recomputed,
        leagueName: league?.name ?? this.selectedLeagueId,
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
    try {
      // Pull a generous page so most installs see the full list.
      const data = await this.admin.leagues({ page: 0, size: 200 });
      this.leagues = data.rows;
    } catch {
      this.leagues = [];
    } finally {
      this.cdr.markForCheck();
    }
  }
}
