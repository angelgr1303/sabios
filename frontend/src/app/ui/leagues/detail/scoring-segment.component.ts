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
      @if (!canEdit()) {
        <div class="mx-2 mt-3 mb-3 rounded-2xl bg-gradient-to-br from-sabios-primary to-sabios-mid
                    text-white p-5 ring-1 ring-white/10 shadow-sabios-card">
          <div class="flex items-center gap-2 mb-1">
            <span class="text-xl">👑</span>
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
            } @else {
              <ion-icon name="lock-closed" class="text-sabios-muted/40 text-sm ml-1"></ion-icon>
            }
          </button>
        }
      </div>

    }

    <!-- Custom score editor overlay (PLATINUM only) — slides from the bottom.
         z-60 so it sits above the global footer (z-40). Pads its bottom by
         the footer height + safe-area so the Guardar button is always
         tappable. -->
    @if (editingRule) {
      <div class="fixed inset-0 z-[60] flex items-end" (click)="closeEditor()">
        <!-- Backdrop -->
        <div class="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
        <!-- Sheet -->
        <div class="relative w-full bg-white rounded-t-3xl shadow-2xl p-6
                    animate-slide-up max-h-[85vh] overflow-y-auto"
             style="padding-bottom: calc(2rem + 72px + env(safe-area-inset-bottom));"
             (click)="$event.stopPropagation()">
          <div class="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-4"></div>

          <div class="flex items-center gap-3 mb-2">
            <div class="w-12 h-12 rounded-2xl bg-sabios-bg flex items-center justify-center text-2xl">
              {{ iconFor(editingRule.ruleKey) }}
            </div>
            <div class="flex-1 min-w-0">
              <h2 class="font-display text-lg font-extrabold text-sabios-primary">
                {{ editingRule.label }}
              </h2>
              <p class="text-xs text-sabios-muted">{{ editingRule.description }}</p>
            </div>
          </div>

          <!-- Big number + stepper -->
          <div class="mt-6 mb-4 flex items-center justify-center gap-5">
            <button type="button" (click)="bumpPoints(-1)"
              class="w-14 h-14 rounded-full bg-sabios-bg ring-1 ring-black/5
                     text-sabios-primary text-3xl font-extrabold leading-none
                     hover:bg-sabios-accent/30 active:scale-95 transition-all">−</button>
            <div class="flex flex-col items-center min-w-[120px]">
              <span class="font-display text-7xl font-extrabold leading-none
                           bg-sabios-gold bg-clip-text text-transparent">{{ editingPoints }}</span>
              <span class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-muted mt-1">
                {{ editingPoints === 1 ? 'punto' : 'puntos' }}
              </span>
            </div>
            <button type="button" (click)="bumpPoints(1)"
              class="w-14 h-14 rounded-full bg-sabios-bg ring-1 ring-black/5
                     text-sabios-primary text-3xl font-extrabold leading-none
                     hover:bg-sabios-accent/30 active:scale-95 transition-all">+</button>
          </div>

          <!-- Quick presets -->
          <div class="text-[10px] uppercase tracking-[0.18em] font-bold text-sabios-muted mb-2 text-center">
            Atajos
          </div>
          <div class="grid grid-cols-5 gap-2 mb-6">
            @for (p of presets; track p) {
              <button type="button" (click)="setPoints(p)"
                [class.ring-sabios-accent]="editingPoints === p"
                [class.ring-2]="editingPoints === p"
                class="py-2.5 rounded-xl bg-sabios-bg ring-1 ring-slate-200
                       text-sabios-primary font-bold text-sm
                       hover:bg-sabios-accent/20 active:scale-95 transition-all">
                {{ p }}
              </button>
            }
          </div>

          <div class="flex gap-3">
            <button type="button" (click)="closeEditor()"
              class="flex-1 py-3 rounded-2xl bg-sabios-bg text-sabios-primary font-semibold
                     hover:brightness-95 active:scale-[0.98] transition-all">
              Cancelar
            </button>
            <button type="button" (click)="confirmEdit()"
              class="flex-1 py-3 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all">
              Guardar
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    @keyframes slide-up {
      from { transform: translateY(100%); opacity: 0; }
      to   { transform: translateY(0);    opacity: 1; }
    }
    .animate-slide-up { animation: slide-up 220ms cubic-bezier(0.16, 1, 0.3, 1); }
  `],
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

  public editingRule: ScoringRuleView | null = null;
  public editingPoints = 0;
  public readonly presets: number[] = [1, 2, 3, 5, 10, 15, 20, 25, 40, 50];

  protected editRule(rule: ScoringRuleView): void {
    if (!this.canEdit() || !this.leagueId) return;
    this.editingRule = rule;
    this.editingPoints = rule.points;
  }

  protected closeEditor(): void {
    this.editingRule = null;
  }

  protected bumpPoints(delta: number): void {
    this.editingPoints = Math.max(0, Math.min(999, this.editingPoints + delta));
  }

  protected setPoints(value: number): void {
    this.editingPoints = Math.max(0, Math.min(999, value));
  }

  protected async confirmEdit(): Promise<void> {
    if (!this.editingRule || !this.leagueId) return;
    const rule = this.editingRule;
    const points = this.editingPoints;
    if (!Number.isFinite(points) || points < 0) return;
    try {
      await this.api.post(
        `/leagues/${this.leagueId}/scoring/rules`,
        { ruleKey: rule.ruleKey, points },
      );
      await this.reload();
      await this.toast.show(`${rule.label}: ${points} pts`, 'success');
      this.editingRule = null;
    } catch {
      // ApiClient already surfaces an alert.
    }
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
      best_young_player: '🚀',
      top_assister: '⚡',
      match_cards: '🟨',
      match_mvp: '🏅',
      third_place: '🥉',
      silver_ball: '🥈',
      match_penalty_reached: '🥅',
      joker_multiplier: '🃏',
    };
    return map[key] ?? '⭐';
  }
}
