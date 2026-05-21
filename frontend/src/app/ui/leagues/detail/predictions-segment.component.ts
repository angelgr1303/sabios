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
  proOnly?: boolean;
  locked?: boolean;
  filled?: boolean;
  summary?: string;
  targetId?: string;
}

const GLOBAL_SLOTS: PredictionSlot[] = [
  { type: 'tournament_winner', label: 'Ganador del Mundial', description: 'Equipo campeón' },
  { type: 'top_scorer',        label: 'Pichichi',            description: 'Máximo goleador' },
  { type: 'mvp',               label: 'Balón de Oro',        description: 'MVP del torneo',          proOnly: true },
  { type: 'golden_glove',      label: 'Mejor portero',       description: 'Yashin / Zamora',         proOnly: true },
  { type: 'revelation_team',   label: 'Revelación',          description: 'Equipo revelación',       proOnly: true },
  { type: 'top_assister',      label: 'Máximo asistente',    description: 'Líder en asistencias',    proOnly: true },
];

const GROUP_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

@Component({
  selector: 'app-predictions-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, LockedTagComponent, ProBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Global predictions -->
    <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mt-4 mb-2 px-2">
      Apuestas globales
    </h2>
    <ion-list inset="true" class="sabios-card">
      @for (slot of globalSlots; track slot.type) {
        <ion-item button="true" (click)="openSlot(slot)">
          <ion-label>
            <h3 class="font-semibold flex items-center gap-2">
              {{ slot.label }}
              @if (slot.proOnly) { <app-pro-badge></app-pro-badge> }
            </h3>
            <p class="text-sm text-sabios-muted">{{ slot.summary || slot.description }}</p>
          </ion-label>
          @if (slot.locked) { <app-locked-tag slot="end"></app-locked-tag> }
        </ion-item>
      }
    </ion-list>

    <!-- Group winners -->
    <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mt-4 mb-2 px-2">
      Por grupos
    </h2>
    <ion-list inset="true" class="sabios-card">
      @for (g of groups; track g) {
        <ion-item button="true" (click)="openGroupSlot(g)">
          <ion-label>
            <h3 class="font-semibold">Grupo {{ g }}</h3>
            <p class="text-sm text-sabios-muted">Predice 1º y 2º</p>
          </ion-label>
        </ion-item>
      }
    </ion-list>

    <!-- Per-match predictions -->
    <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mt-4 mb-2 px-2">
      Por partido
    </h2>
    <ion-accordion-group>
      @for (md of matchdays; track md) {
        <ion-accordion [value]="md">
          <ion-item slot="header" color="light">
            <ion-label class="font-semibold">Jornada {{ md }}</ion-label>
          </ion-item>
          <div slot="content" class="px-3 py-2 text-sabios-muted text-sm">
            <!-- TODO(merge): render `MatchCardComponent` rows here with `myPrediction`. -->
            Aún sin partidos cargados.
          </div>
        </ion-accordion>
      }
    </ion-accordion-group>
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
