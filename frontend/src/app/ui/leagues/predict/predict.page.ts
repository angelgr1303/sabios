import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { LockedTagComponent } from '@app/ui/shared/components/locked-tag.component';
import { TeamBadgeComponent } from '@app/ui/shared/components/team-badge.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { uuid } from '@domain/function/uuid.helper';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';

// TODO(merge):
// import { PredictionApi } from '@domain/service/api/prediction.api';
// import { TournamentApi } from '@domain/service/api/tournament.api';
// import { Match, Team, Player } from '@domain/model/tournament/*';

type PredictionType =
  | 'match_exact'
  | 'group_winner'
  | 'tournament_winner'
  | 'top_scorer';

interface MatchLike {
  id: string;
  homeTeam?: { id?: string; code?: string; name?: string };
  awayTeam?: { id?: string; code?: string; name?: string };
  kickoffAt?: string;
  status?: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
  homeGoals?: number | null;
  awayGoals?: number | null;
}

interface TeamLike { id: string; code: string; name: string; group?: string }
interface PlayerLike { id: string; name: string; teamCode?: string }

const GROUP_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

/**
 * Multi-variant prediction page. The route `:type` decides which form to render:
 *
 *   match_exact       → list of matches with home/away score inputs.
 *   group_winner      → 8 group tabs; per group picks 1st and 2nd team.
 *   tournament_winner → searchable picker over the 32 teams.
 *   top_scorer        → searchable picker over all players.
 */
@Component({
  selector: 'app-predict-page',
  standalone: true,
  imports: [
    CommonModule, FormsModule, IonicModule,
    LockedTagComponent, TeamBadgeComponent, EmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="'/leagues/' + leagueId"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ title() }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">

      <!-- match_exact -->
      @if (type === 'match_exact') {
        @if (matches.length === 0) {
          <app-empty-state icon="football-outline" title="Sin partidos para predecir"></app-empty-state>
        } @else {
          <ion-list inset="true" class="sabios-card">
            @for (m of matches; track m.id) {
              <ion-item lines="full">
                <ion-label>
                  <div class="flex items-center justify-between gap-2">
                    <app-team-badge [team]="m.homeTeam ?? null"></app-team-badge>
                    <span class="text-sabios-muted text-xs">vs</span>
                    <app-team-badge [team]="m.awayTeam ?? null"></app-team-badge>
                  </div>
                  <p class="text-xs text-sabios-muted mt-1">{{ kickoffLabel(m) }}</p>
                </ion-label>
                <div slot="end" class="flex items-center gap-2">
                  @if (isLocked(m)) {
                    <app-locked-tag></app-locked-tag>
                  } @else {
                    <ion-input
                      type="number"
                      min="0" max="9" inputmode="numeric"
                      [ngModel]="entryFor(m.id).home"
                      (ngModelChange)="setHome(m.id, $event)"
                      class="w-12 text-center font-bold border rounded-md">
                    </ion-input>
                    <span class="text-sabios-muted">-</span>
                    <ion-input
                      type="number"
                      min="0" max="9" inputmode="numeric"
                      [ngModel]="entryFor(m.id).away"
                      (ngModelChange)="setAway(m.id, $event)"
                      class="w-12 text-center font-bold border rounded-md">
                    </ion-input>
                  }
                </div>
              </ion-item>
            }
          </ion-list>
          <ion-button expand="block" color="primary" class="mt-4" (click)="submitMatchExact()">
            Guardar predicciones
          </ion-button>
        }
      }

      <!-- group_winner -->
      @if (type === 'group_winner') {
        <ion-segment [value]="selectedGroup" (ionChange)="selectedGroup = $any($event.detail.value)" color="primary" scrollable="true">
          @for (g of groups; track g) {
            <ion-segment-button [value]="g"><ion-label>{{ g }}</ion-label></ion-segment-button>
          }
        </ion-segment>

        <ion-list inset="true" class="sabios-card mt-4">
          <ion-item>
            <ion-label position="stacked">1º del Grupo {{ selectedGroup }}</ion-label>
            <ion-select interface="action-sheet" [(ngModel)]="groupFirstTeamId">
              @for (t of groupTeams(selectedGroup); track t.id) {
                <ion-select-option [value]="t.id">{{ t.code }} — {{ t.name }}</ion-select-option>
              }
            </ion-select>
          </ion-item>
          <ion-item>
            <ion-label position="stacked">2º del Grupo {{ selectedGroup }}</ion-label>
            <ion-select interface="action-sheet" [(ngModel)]="groupSecondTeamId">
              @for (t of groupTeams(selectedGroup); track t.id) {
                <ion-select-option [value]="t.id">{{ t.code }} — {{ t.name }}</ion-select-option>
              }
            </ion-select>
          </ion-item>
        </ion-list>
        <ion-button expand="block" color="primary" class="mt-4" (click)="submitGroupWinner()"
                    [disabled]="!groupFirstTeamId || !groupSecondTeamId || groupFirstTeamId === groupSecondTeamId">
          Guardar
        </ion-button>
      }

      <!-- tournament_winner -->
      @if (type === 'tournament_winner') {
        <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."></ion-searchbar>
        <ion-list inset="true" class="sabios-card">
          @for (t of filteredTeams(); track t.id) {
            <ion-item button="true" (click)="winnerTeamId = t.id"
                     [color]="winnerTeamId === t.id ? 'secondary' : undefined">
              <ion-label>
                <h3 class="font-semibold">{{ t.code }} — {{ t.name }}</h3>
                @if (t.group) { <p class="text-xs text-sabios-muted">Grupo {{ t.group }}</p> }
              </ion-label>
              @if (winnerTeamId === t.id) {
                <ion-icon slot="end" name="checkmark-circle"></ion-icon>
              }
            </ion-item>
          }
        </ion-list>
        <ion-button expand="block" color="primary" class="mt-4" (click)="submitTournamentWinner()" [disabled]="!winnerTeamId">
          Guardar
        </ion-button>
      }

      <!-- top_scorer -->
      @if (type === 'top_scorer') {
        <ion-searchbar [(ngModel)]="playerQuery" placeholder="Busca jugador..."></ion-searchbar>
        <ion-list inset="true" class="sabios-card">
          @for (p of filteredPlayers(); track p.id) {
            <ion-item button="true" (click)="topScorerPlayerId = p.id"
                     [color]="topScorerPlayerId === p.id ? 'secondary' : undefined">
              <ion-label>
                <h3 class="font-semibold">{{ p.name }}</h3>
                @if (p.teamCode) { <p class="text-xs text-sabios-muted">{{ p.teamCode }}</p> }
              </ion-label>
              @if (topScorerPlayerId === p.id) {
                <ion-icon slot="end" name="checkmark-circle"></ion-icon>
              }
            </ion-item>
          }
        </ion-list>
        <ion-button expand="block" color="primary" class="mt-4" (click)="submitTopScorer()" [disabled]="!topScorerPlayerId">
          Guardar
        </ion-button>
      }
    </ion-content>
  `,
})
export class PredictPage extends BasePage implements OnInit {
  public leagueId: string | null = null;
  public type: PredictionType = 'match_exact';

  // match_exact
  public matches: MatchLike[] = [];
  public matchPredictions: Record<string, { home: number | null; away: number | null }> = {};

  // group_winner
  public readonly groups = GROUP_KEYS;
  public teams: TeamLike[] = [];
  public selectedGroup: string = 'A';
  public groupFirstTeamId: string | null = null;
  public groupSecondTeamId: string | null = null;

  // tournament_winner
  public teamQuery = '';
  public winnerTeamId: string | null = null;

  // top_scorer
  public players: PlayerLike[] = [];
  public playerQuery = '';
  public topScorerPlayerId: string | null = null;

  public ngOnInit(): void {
    this.leagueId = this.paramOrNull('id');
    const t = this.paramOrNull('type') ?? 'match_exact';
    this.type = this.parseType(t);

    const queryGroup = this.route.snapshot.queryParamMap.get('group');
    if (queryGroup && this.groups.includes(queryGroup)) this.selectedGroup = queryGroup;

    defer(async () => {
      // TODO(merge): load matches/teams/players from respective APIs and
      // hydrate `matchPredictions` from `predictionApi.fetchForLeague(...)`.
      this.ensureMatchPredictionShape();
    });
  }

  /** Initialises one entry per match so the inputs can two-way-bind safely. */
  private ensureMatchPredictionShape(): void {
    for (const m of this.matches) {
      this.matchPredictions[m.id] ??= { home: null, away: null };
    }
  }

  protected entryFor(matchId: string): { home: number | null; away: number | null } {
    return this.matchPredictions[matchId] ??= { home: null, away: null };
  }

  protected setHome(matchId: string, value: number | string | null): void {
    const entry = this.entryFor(matchId);
    entry.home = value === '' || value === null ? null : Number(value);
  }

  protected setAway(matchId: string, value: number | string | null): void {
    const entry = this.entryFor(matchId);
    entry.away = value === '' || value === null ? null : Number(value);
  }

  protected title(): string {
    switch (this.type) {
      case 'match_exact':       return 'Resultados exactos';
      case 'group_winner':      return 'Ganadores de grupo';
      case 'tournament_winner': return 'Ganador del Mundial';
      case 'top_scorer':        return 'Pichichi';
    }
  }

  protected isLocked(m: MatchLike): boolean {
    if (m.status && m.status !== 'scheduled') return true;
    if (!m.kickoffAt) return false;
    return new Date(m.kickoffAt).getTime() <= Date.now();
  }

  protected kickoffLabel(m: MatchLike): string {
    if (!m.kickoffAt) return '';
    return new Date(m.kickoffAt).toLocaleString('es-ES', {
      weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  }

  protected groupTeams(group: string): TeamLike[] {
    return this.teams.filter((t) => t.group === group);
  }

  protected filteredTeams(): TeamLike[] {
    const q = this.teamQuery.trim().toLowerCase();
    if (!q) return this.teams;
    return this.teams.filter((t) =>
      t.code.toLowerCase().includes(q) || t.name.toLowerCase().includes(q),
    );
  }

  protected filteredPlayers(): PlayerLike[] {
    const q = this.playerQuery.trim().toLowerCase();
    if (!q) return this.players;
    return this.players.filter((p) => p.name.toLowerCase().includes(q));
  }

  // ---------------------------------------------------------------------------

  protected async submitMatchExact(): Promise<void> {
    if (!this.leagueId) return;
    const entries = Object.entries(this.matchPredictions)
      .filter(([_, v]) => v.home !== null && v.away !== null);
    if (entries.length === 0) {
      await this.toast.show('Nada que guardar', 'info');
      return;
    }
    try {
      for (const [matchId, score] of entries) {
        const _command = {
          id: uuid(),
          leagueId: this.leagueId,
          type: 'match_exact',
          targetId: matchId,
          payloadJson: JSON.stringify({ homeGoals: score.home, awayGoals: score.away }),
          isJoker: false,
        };
        // TODO(merge): await this.predictionApi.place(_command);
      }
      await this.toast.show('Predicciones guardadas', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitGroupWinner(): Promise<void> {
    if (!this.leagueId || !this.groupFirstTeamId || !this.groupSecondTeamId) return;
    try {
      const _command = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'group_winner',
        targetId: this.selectedGroup,
        payloadJson: JSON.stringify({
          groupKey: this.selectedGroup,
          firstTeamId: this.groupFirstTeamId,
          secondTeamId: this.groupSecondTeamId,
        }),
        isJoker: false,
      };
      // TODO(merge): await this.predictionApi.place(_command);
      await this.toast.show(`Grupo ${this.selectedGroup} guardado`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitTournamentWinner(): Promise<void> {
    if (!this.leagueId || !this.winnerTeamId) return;
    try {
      const _command = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'tournament_winner',
        targetId: this.winnerTeamId,
        payloadJson: JSON.stringify({ teamId: this.winnerTeamId }),
        isJoker: false,
      };
      // TODO(merge): await this.predictionApi.place(_command);
      await this.toast.show('Ganador guardado', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitTopScorer(): Promise<void> {
    if (!this.leagueId || !this.topScorerPlayerId) return;
    try {
      const _command = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'top_scorer',
        targetId: this.topScorerPlayerId,
        payloadJson: JSON.stringify({ playerId: this.topScorerPlayerId }),
        isJoker: false,
      };
      // TODO(merge): await this.predictionApi.place(_command);
      await this.toast.show('Pichichi guardado', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  private parseType(t: string): PredictionType {
    if (t === 'group_winner' || t === 'tournament_winner' || t === 'top_scorer') return t;
    return 'match_exact';
  }
}
