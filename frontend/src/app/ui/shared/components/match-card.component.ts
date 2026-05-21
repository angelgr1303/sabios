import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { TeamBadgeComponent } from './team-badge.component';
import { LockedTagComponent } from './locked-tag.component';

// TODO(merge): Real models from sibling agent at `@domain/model/tournament/*`.
interface TeamLike { id?: string; code?: string; name?: string; crestUrl?: string }
interface MatchLike {
  id?: string;
  matchday?: string | number;
  stage?: string;
  homeTeam?: TeamLike;
  awayTeam?: TeamLike;
  homeGoals?: number | null;
  awayGoals?: number | null;
  kickoffAt?: string;
  status?: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
}
interface PredictionLike { homeGoals?: number; awayGoals?: number; points?: number }

/**
 * Compact card for a single fixture. Shows the two teams, current score (or
 * kickoff time if scheduled) and a status pill. Optionally renders the user's
 * own prediction in a small footer strip.
 */
@Component({
  selector: 'app-match-card',
  standalone: true,
  imports: [CommonModule, IonicModule, TeamBadgeComponent, LockedTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-card class="m-0 sabios-card" button="true">
      <div class="px-4 py-3 flex items-center gap-3">
        <div class="flex-1 flex flex-col gap-1">
          <app-team-badge [team]="match?.homeTeam ?? null" [showName]="true"></app-team-badge>
          <app-team-badge [team]="match?.awayTeam ?? null" [showName]="true"></app-team-badge>
        </div>
        <div class="flex flex-col items-end gap-1">
          @if (isFinishedOrLive()) {
            <div class="text-2xl font-bold text-sabios-primary leading-none">
              {{ match?.homeGoals ?? 0 }} - {{ match?.awayGoals ?? 0 }}
            </div>
            @if (match?.status === 'live') {
              <span class="text-xs font-semibold text-sabios-danger uppercase tracking-wider">En vivo</span>
            } @else {
              <span class="text-xs text-sabios-muted">Final</span>
            }
          } @else {
            <div class="text-sm font-semibold text-sabios-primary">{{ kickoffLabel() }}</div>
            <span class="text-xs text-sabios-muted">{{ match?.stage || 'Fase de grupos' }}</span>
          }
        </div>
      </div>
      @if (myPrediction) {
        <div class="px-4 py-2 bg-sabios-bg flex items-center justify-between text-sm">
          <span class="text-sabios-muted">Tu predicción</span>
          <span class="font-semibold text-sabios-primary">
            {{ myPrediction.homeGoals ?? 0 }} - {{ myPrediction.awayGoals ?? 0 }}
          </span>
          @if (locked()) { <app-locked-tag></app-locked-tag> }
        </div>
      }
    </ion-card>
  `,
})
export class MatchCardComponent {
  @Input() public match: MatchLike | null = null;
  @Input() public myPrediction: PredictionLike | null = null;

  protected isFinishedOrLive(): boolean {
    const s = this.match?.status;
    return s === 'finished' || s === 'live';
  }

  protected locked(): boolean {
    if (!this.match?.kickoffAt) return false;
    return new Date(this.match.kickoffAt).getTime() <= Date.now();
  }

  protected kickoffLabel(): string {
    if (!this.match?.kickoffAt) return '';
    const d = new Date(this.match.kickoffAt);
    return d.toLocaleString('es-ES', {
      weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  }
}
