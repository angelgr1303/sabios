import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { MatchCardComponent } from '@app/ui/shared/components/match-card.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { Router } from '@domain/ionic/router';

// TODO(merge): pulled from sibling agent.
// import { MatchApi } from '@domain/service/api/match.api';
// import { PredictionApi } from '@domain/service/api/prediction.api';

interface MatchLike {
  id: string;
  matchday?: string | number;
  homeTeam?: { code?: string; name?: string; crestUrl?: string };
  awayTeam?: { code?: string; name?: string; crestUrl?: string };
  homeGoals?: number | null;
  awayGoals?: number | null;
  kickoffAt?: string;
  status?: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
}

interface PredictionLike { matchId: string; homeGoals?: number; awayGoals?: number; points?: number }

/**
 * Matches view within a league context: shows each fixture with the user's
 * own per-match prediction inline (if any).
 */
@Component({
  selector: 'app-matches-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, MatchCardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (matches.length === 0) {
      <app-empty-state
        icon="football-outline"
        title="Sin partidos cargados"
        subtitle="Los partidos del Mundial aparecerán aquí cuando estén disponibles.">
      </app-empty-state>
    } @else {
      <div class="flex flex-col gap-3 pt-2">
        @for (match of matches; track match.id) {
          <app-match-card
            [match]="match"
            [myPrediction]="predictionFor(match.id)"
            (click)="open(match.id)">
          </app-match-card>
        }
      </div>
    }
  `,
})
export class MatchesSegmentComponent {
  @Input() public leagueId: string | null = null;

  private readonly router = inject(Router);

  public matches: MatchLike[] = []; // TODO(merge): bind to matchApi.all$().
  public predictionsByMatch: Record<string, PredictionLike> = {};

  protected predictionFor(matchId: string): PredictionLike | null {
    return this.predictionsByMatch[matchId] ?? null;
  }

  protected async open(id: string): Promise<void> {
    await this.router.navigate(['/matches', id]);
  }
}
