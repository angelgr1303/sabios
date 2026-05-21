import { ChangeDetectionStrategy, Component, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, AlertController } from '@ionic/angular';

import { BaseComponent } from '@app/ui/shared/base/base.component';
import { PointsPillComponent } from '@app/ui/shared/components/points-pill.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { ApiClient } from '@domain/service/network/api.client';
import { LeagueApi } from '@domain/service/api/league.api';
import { Toast } from '@domain/ionic/toast.ionic';
import { Router } from '@domain/ionic/router';
import { defer } from '@domain/function/promise.helper';
import { League, isPlatinum } from '@domain/model/league.model';

/** Wire-format row returned by `GET /user/leagues/{id}/scoring/rules`. */
interface ScoringRuleView {
  ruleKey: string;
  points: number;
  overridden: boolean;
  label: string;
  description: string;
}

/**
 * "Reglas" tab inside league detail. Lists the active scoring rules and lets
 * PLATINUM league owners override the points per rule. Free / PRO leagues
 * see the same list read-only plus an upsell footer.
 */
@Component({
  selector: 'app-scoring-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, PointsPillComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading) {
      <div class="px-2 py-10 text-center text-sabios-muted text-sm">Cargando reglas...</div>
    } @else if (rules.length === 0) {
      <app-empty-state
        icon="calculator-outline"
        title="Sin reglas todavía"
        subtitle="Aún no se han cargado las reglas de puntuación.">
      </app-empty-state>
    } @else {
      <div class="mx-2 mt-3 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
        @for (r of rules; track r.ruleKey) {
          <button
            type="button"
            (click)="editRule(r)"
            [disabled]="!canEdit()"
            class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                   text-left disabled:cursor-default"
            [class.hover:bg-sabios-bg]="canEdit()">
            <div class="w-10 h-10 rounded-xl bg-sabios-bg flex items-center justify-center text-xl">
              {{ iconFor(r.ruleKey) }}
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <h3 class="font-bold text-sabios-primary truncate">{{ r.label }}</h3>
                @if (r.overridden) {
                  <span class="text-xs" title="Personalizado para esta liga">⭐</span>
                }
              </div>
              <p class="text-xs text-sabios-muted leading-tight">{{ r.description }}</p>
            </div>
            <app-points-pill [value]="r.points"></app-points-pill>
            @if (canEdit()) {
              <ion-icon name="create-outline" class="text-sabios-muted text-sm ml-1"></ion-icon>
            }
          </button>
        }
      </div>

      @if (!canEdit()) {
        <div class="mx-2 mt-4 rounded-2xl bg-gradient-to-br from-sabios-primary to-sabios-mid
                    text-white p-5 ring-1 ring-white/10 shadow-sabios-card">
          <div class="flex items-center gap-2 mb-1">
            <span class="text-xl">⭐</span>
            <h4 class="font-display text-base font-extrabold">Personaliza tu liga</h4>
          </div>
          <p class="text-sm text-white/80 leading-snug">
            Activa <span class="font-bold text-sabios-accent">Liga PLATINUM</span> para
            personalizar los puntos de cada regla.
          </p>
          <button
            type="button"
            (click)="goUpgrade()"
            class="mt-3 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
                   bg-sabios-gold text-sabios-primary font-extrabold tracking-wide
                   shadow-sabios-glow hover:brightness-105 active:scale-[0.98] transition-all">
            <ion-icon name="sparkles"></ion-icon>
            Mejorar a PLATINUM
          </button>
        </div>
      }
    }
  `,
})
export class ScoringSegmentComponent extends BaseComponent implements OnInit {
  @Input() public leagueId: string | null = null;

  private readonly api = inject(ApiClient);
  private readonly leagueApi = inject(LeagueApi);
  private readonly toast = inject(Toast);
  private readonly router = inject(Router);
  private readonly alertCtrl = inject(AlertController);

  public rules: ScoringRuleView[] = [];
  public loading = true;
  public league: League | null = null;

  public ngOnInit(): void {
    if (this.leagueId) {
      this.subscribe(this.leagueApi.byId$(this.leagueId), (l) => (this.league = l));
    }
    defer(async () => {
      await this.reload();
    });
  }

  protected canEdit(): boolean {
    return isPlatinum(this.league);
  }

  protected async reload(): Promise<void> {
    if (!this.leagueId) return;
    this.loading = true;
    try {
      this.rules = await this.api.get<ScoringRuleView[]>(
        `/leagues/${this.leagueId}/scoring/rules`,
      );
    } catch {
      this.rules = [];
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  protected async editRule(rule: ScoringRuleView): Promise<void> {
    if (!this.canEdit() || !this.leagueId) return;
    const alert = await this.alertCtrl.create({
      header: rule.label,
      message: rule.description,
      inputs: [{
        name: 'points',
        type: 'number',
        min: 0,
        max: 999,
        value: rule.points,
        placeholder: 'Puntos',
      }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Guardar',
          handler: async (data) => {
            const points = Number(data?.points);
            if (!Number.isFinite(points) || points < 0) return false;
            try {
              await this.api.post(
                `/leagues/${this.leagueId}/scoring/rules`,
                { ruleKey: rule.ruleKey, points },
              );
              await this.reload();
              await this.toast.show('Regla actualizada', 'success');
            } catch {
              // ApiClient already surfaces an alert.
            }
            return true;
          },
        },
      ],
      cssClass: 'alert-modal',
    });
    await alert.present();
  }

  protected async goUpgrade(): Promise<void> {
    if (!this.leagueId) return;
    await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
  }

  protected iconFor(key: string): string {
    const map: Record<string, string> = {
      match_exact_score: '🎯',
      match_winner_only: '✅',
      match_draw_only: '🤝',
      group_winner_1st_correct: '🥇',
      group_winner_2nd_correct: '🥈',
      group_winner_both_correct: '🎖️',
      tournament_winner: '🏆',
      top_scorer: '⚽',
      mvp: '🥇',
      golden_glove: '🧤',
      revelation_team: '🚀',
      top_assister: '⚡',
      match_mvp: '🏅',
      joker_multiplier: '🃏',
    };
    return map[key] ?? '⭐';
  }
}
