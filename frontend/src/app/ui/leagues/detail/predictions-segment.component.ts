import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { LockedTagComponent } from '@app/ui/shared/components/locked-tag.component';
import { ProBadgeComponent } from '@app/ui/shared/components/pro-badge.component';
import { Router } from '@domain/ionic/router';

// TODO(merge): wire to real `predictionApi.fetchForLeague(id)` and use the
// `Prediction` model's `type` string-union from the sibling agent.

type PredictionType =
  | 'match_exact'
  | 'group_winner'
  | 'tournament_winner'
  | 'top_scorer'
  | 'mvp'
  | 'golden_glove'
  | 'revelation_team'
  | 'top_assister'
  | 'match_mvp';

interface PredictionSlot {
  type: PredictionType;
  label: string;
  description: string;
  icon: string;
  emoji: string;
  proOnly?: boolean;
  locked?: boolean;
  filled?: boolean;
  summary?: string;
  targetId?: string;
}

const GLOBAL_SLOTS: PredictionSlot[] = [
  { type: 'tournament_winner', label: 'Ganador del Mundial', description: 'Equipo campeón',          icon: 'trophy',     emoji: '🏆' },
  { type: 'top_scorer',        label: 'Pichichi',            description: 'Máximo goleador',        icon: 'football',   emoji: '⚽' },
  { type: 'mvp',               label: 'Balón de Oro',        description: 'MVP del torneo',         icon: 'star',       emoji: '🥇', proOnly: true },
  { type: 'golden_glove',      label: 'Mejor portero',       description: 'Yashin / Zamora',        icon: 'hand-right', emoji: '🧤', proOnly: true },
  { type: 'revelation_team',   label: 'Revelación',          description: 'Equipo revelación',      icon: 'rocket',     emoji: '🚀', proOnly: true },
  { type: 'top_assister',      label: 'Máximo asistente',    description: 'Líder en asistencias',   icon: 'flash',      emoji: '⚡', proOnly: true },
];

const GROUP_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

@Component({
  selector: 'app-predictions-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, LockedTagComponent, ProBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Global predictions -->
    <div class="flex items-center gap-3 mt-3 mb-2 px-2">
      <h2 class="font-display text-base font-extrabold text-sabios-primary tracking-tight">
        Apuestas globales
      </h2>
      <div class="flex-1 h-[2px] bg-sabios-gold/60 rounded-full"></div>
    </div>
    <div class="mx-2 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
      @for (slot of globalSlots; track slot.type) {
        <button
          type="button"
          (click)="openSlot(slot)"
          class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                 hover:bg-sabios-bg transition-colors text-left">
          <div class="w-11 h-11 rounded-xl bg-sabios-bg flex items-center justify-center text-2xl">
            {{ slot.emoji }}
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <h3 class="font-bold text-sabios-primary truncate">{{ slot.label }}</h3>
              @if (slot.proOnly) { <app-pro-badge></app-pro-badge> }
            </div>
            <p class="text-xs text-sabios-muted">{{ slot.summary || slot.description }}</p>
          </div>
          @if (slot.locked) {
            <app-locked-tag></app-locked-tag>
          } @else {
            <ion-icon name="chevron-forward" class="text-sabios-muted"></ion-icon>
          }
        </button>
      }
    </div>

    <!-- Group winners -->
    <div class="flex items-center gap-3 mt-6 mb-2 px-2">
      <h2 class="font-display text-base font-extrabold text-sabios-primary tracking-tight">
        Por grupos
      </h2>
      <div class="flex-1 h-[2px] bg-sabios-gold/60 rounded-full"></div>
    </div>
    <div class="mx-2 grid grid-cols-4 gap-2">
      @for (g of groups; track g) {
        <button
          type="button"
          (click)="openGroupSlot(g)"
          class="aspect-square rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5
                 flex flex-col items-center justify-center gap-1
                 hover:-translate-y-1 hover:shadow-sabios-lift active:scale-95 transition-all">
          <span class="font-display text-3xl font-extrabold
                       bg-sabios-gold bg-clip-text text-transparent leading-none">{{ g }}</span>
          <span class="text-[10px] uppercase tracking-wider text-sabios-muted font-bold">Grupo</span>
        </button>
      }
    </div>

    <!-- Per-match predictions -->
    <div class="flex items-center gap-3 mt-6 mb-2 px-2">
      <h2 class="font-display text-base font-extrabold text-sabios-primary tracking-tight">
        Por partido
      </h2>
      <div class="flex-1 h-[2px] bg-sabios-gold/60 rounded-full"></div>
    </div>
    @if (matchdays.length === 0) {
      <div class="mx-2 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 px-6 py-8 text-center">
        <p class="text-sm text-sabios-muted">Aún sin partidos cargados.</p>
        <p class="text-xs text-sabios-muted mt-1">Las predicciones por partido aparecerán cuando estén disponibles.</p>
      </div>
    } @else {
      <ion-accordion-group class="mx-2">
        @for (md of matchdays; track md) {
          <ion-accordion [value]="md">
            <ion-item slot="header" color="light">
              <ion-label class="font-bold">Jornada {{ md }}</ion-label>
            </ion-item>
            <div slot="content" class="px-3 py-2 text-sabios-muted text-sm">
              <!-- TODO(merge): render MatchCardComponent rows here with myPrediction. -->
              Aún sin partidos cargados.
            </div>
          </ion-accordion>
        }
      </ion-accordion-group>
    }
  `,
})
export class PredictionsSegmentComponent {
  @Input() public leagueId: string | null = null;

  private readonly router = inject(Router);

  public readonly globalSlots = GLOBAL_SLOTS;
  public readonly groups = GROUP_KEYS;
  public readonly matchdays: string[] = []; // TODO(merge): populated from MatchApi.

  protected async openSlot(slot: PredictionSlot): Promise<void> {
    if (!this.leagueId) return;
    await this.router.navigate(['/leagues', this.leagueId, 'predict', slot.type]);
  }

  protected async openGroupSlot(group: string): Promise<void> {
    if (!this.leagueId) return;
    await this.router.navigate(['/leagues', this.leagueId, 'predict', 'group_winner'], {
      queryParams: { group },
    });
  }
}
