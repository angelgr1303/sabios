import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { LockedTagComponent } from '@app/ui/shared/components/locked-tag.component';
import { TeamBadgeComponent } from '@app/ui/shared/components/team-badge.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { FlagPipe } from '@app/ui/shared/components/flag.pipe';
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
 *
 * Each variant gets its own visual hero so the user always knows which
 * prediction surface they're on.
 */
@Component({
  selector: 'app-predict-page',
  standalone: true,
  imports: [
    CommonModule, FormsModule, IonicModule,
    LockedTagComponent, TeamBadgeComponent, EmptyStateComponent, FlagPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: transparent; --color: #ffffff; --border-width: 0;" class="sabios-floating-toolbar">
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="'/leagues/' + leagueId" color="light"></ion-back-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <!-- Hero band varies per prediction type -->
      <div class="relative overflow-hidden bg-sabios-hero text-white px-6 pt-20 pb-8">
        <div class="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-sabios-accent/25 blur-[100px] pointer-events-none"></div>
        <div class="absolute -bottom-20 -left-16 w-56 h-56 rounded-full bg-blue-500/20 blur-[100px] pointer-events-none"></div>

        <div class="relative flex items-center gap-4">
          <div class="w-16 h-16 rounded-2xl bg-sabios-glass ring-1 ring-white/15 backdrop-blur-md
                      flex items-center justify-center text-3xl shadow-sabios-card">
            {{ heroIcon() }}
          </div>
          <div class="flex-1">
            <p class="text-[11px] uppercase tracking-[0.18em] text-sabios-accent font-bold">
              Predicción
            </p>
            <h1 class="font-display text-2xl font-extrabold tracking-tight">{{ title() }}</h1>
            <p class="text-xs text-white/70 mt-0.5">{{ subtitle() }}</p>
          </div>
        </div>
      </div>

      <div class="px-3 pb-8 -mt-3 relative z-10">

        <!-- match_exact: tactical-board feel -->
        @if (type === 'match_exact') {
          @if (matches.length === 0) {
            <div class="rounded-3xl bg-white shadow-sabios-card mt-4">
              <app-empty-state icon="football-outline" title="Sin partidos para predecir"></app-empty-state>
            </div>
          } @else {
            <div class="flex flex-col gap-3">
              @for (m of matches; track m.id) {
                <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
                  <div class="px-4 py-2 text-[11px] uppercase tracking-[0.15em]
                              font-semibold text-sabios-muted bg-sabios-bg border-b border-slate-100">
                    {{ kickoffLabel(m) }}
                  </div>
                  <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-4">
                    <!-- Home block -->
                    <div class="flex flex-col items-center text-center">
                      <span class="text-3xl">{{ (m.homeTeam?.code || '') | flag }}</span>
                      <span class="mt-1 text-xs font-extrabold tracking-wider text-sabios-primary">
                        {{ m.homeTeam?.code || '---' }}
                      </span>
                    </div>

                    <!-- Centre: number pad -->
                    <div class="flex items-center gap-2 min-w-[110px] justify-center">
                      @if (isLocked(m)) {
                        <app-locked-tag></app-locked-tag>
                      } @else {
                        <input
                          type="number" min="0" max="9" inputmode="numeric"
                          [ngModel]="entryFor(m.id).home"
                          (ngModelChange)="setHome(m.id, $event)"
                          class="sabios-score-input">
                        <span class="text-sabios-muted font-bold">–</span>
                        <input
                          type="number" min="0" max="9" inputmode="numeric"
                          [ngModel]="entryFor(m.id).away"
                          (ngModelChange)="setAway(m.id, $event)"
                          class="sabios-score-input">
                      }
                    </div>

                    <!-- Away block -->
                    <div class="flex flex-col items-center text-center">
                      <span class="text-3xl">{{ (m.awayTeam?.code || '') | flag }}</span>
                      <span class="mt-1 text-xs font-extrabold tracking-wider text-sabios-primary">
                        {{ m.awayTeam?.code || '---' }}
                      </span>
                    </div>
                  </div>
                </div>
              }
            </div>
            <button
              type="button"
              (click)="submitMatchExact()"
              class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all">
              Guardar predicciones
            </button>
          }
        }

        <!-- group_winner -->
        @if (type === 'group_winner') {
          <!-- Group chips -->
          <div class="flex gap-1.5 p-1.5 mt-3 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-x-auto">
            @for (g of groups; track g) {
              <button
                type="button"
                (click)="selectedGroup = g"
                [class.sabios-group-chip-active]="selectedGroup === g"
                class="sabios-group-chip">
                {{ g }}
              </button>
            }
          </div>

          <!-- Group letter hero -->
          <div class="mt-5 rounded-3xl bg-sabios-hero text-white p-6 shadow-sabios-card overflow-hidden relative">
            <div class="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-sabios-accent/20 blur-2xl pointer-events-none"></div>
            <div class="relative flex items-center gap-4">
              <div class="font-display text-8xl font-extrabold bg-sabios-gold bg-clip-text text-transparent leading-none">
                {{ selectedGroup }}
              </div>
              <div class="flex-1">
                <p class="text-[11px] uppercase tracking-[0.15em] text-sabios-accent font-bold">Grupo</p>
                <p class="text-sm text-white/70 mt-0.5">Predice quién termina 1º y 2º</p>
              </div>
            </div>

            <!-- 4 teams of this group -->
            <div class="grid grid-cols-2 gap-2 mt-5">
              @for (t of groupTeams(selectedGroup); track t.id) {
                <div class="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/8 ring-1 ring-white/10">
                  <span class="text-xl">{{ t.code | flag }}</span>
                  <span class="text-xs font-bold tracking-wider">{{ t.code }}</span>
                  <span class="text-xs text-white/70 truncate">{{ t.name }}</span>
                </div>
              }
              @if (groupTeams(selectedGroup).length === 0) {
                <div class="col-span-2 text-center text-white/50 text-sm py-4">
                  Equipos del grupo no disponibles aún.
                </div>
              }
            </div>
          </div>

          <!-- Pick 1st and 2nd -->
          <div class="rounded-3xl bg-white shadow-sabios-card mt-4 overflow-hidden ring-1 ring-black/5">
            <ion-item lines="full">
              <ion-label position="stacked" class="text-sabios-accent font-bold uppercase text-[11px] tracking-wider">
                🥇 1º del Grupo {{ selectedGroup }}
              </ion-label>
              <ion-select interface="action-sheet" [(ngModel)]="groupFirstTeamId">
                @for (t of groupTeams(selectedGroup); track t.id) {
                  <ion-select-option [value]="t.id">{{ t.code }} — {{ t.name }}</ion-select-option>
                }
              </ion-select>
            </ion-item>
            <ion-item lines="none">
              <ion-label position="stacked" class="text-sabios-accent font-bold uppercase text-[11px] tracking-wider">
                🥈 2º del Grupo {{ selectedGroup }}
              </ion-label>
              <ion-select interface="action-sheet" [(ngModel)]="groupSecondTeamId">
                @for (t of groupTeams(selectedGroup); track t.id) {
                  <ion-select-option [value]="t.id">{{ t.code }} — {{ t.name }}</ion-select-option>
                }
              </ion-select>
            </ion-item>
          </div>

          <button
            type="button"
            (click)="submitGroupWinner()"
            [disabled]="!groupFirstTeamId || !groupSecondTeamId || groupFirstTeamId === groupSecondTeamId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar Grupo {{ selectedGroup }}
          </button>
        }

        <!-- tournament_winner -->
        @if (type === 'tournament_winner') {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
            @if (filteredTeams().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay equipos disponibles aún.
              </div>
            }
            @for (t of filteredTeams(); track t.id) {
              <button
                type="button"
                (click)="winnerTeamId = t.id"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="winnerTeamId === t.id">
                <span class="text-3xl">{{ t.code | flag }}</span>
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.name }}@if (t.group) { · Grupo {{ t.group }} }</div>
                </div>
                @if (winnerTeamId === t.id) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitTournamentWinner()"
            [disabled]="!winnerTeamId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Coronar campeón
          </button>
        }

        <!-- top_scorer -->
        @if (type === 'top_scorer') {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="playerQuery" placeholder="Busca jugador..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
            @if (filteredPlayers().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay jugadores disponibles aún.
              </div>
            }
            @for (p of filteredPlayers(); track p.id) {
              <button
                type="button"
                (click)="topScorerPlayerId = p.id"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="topScorerPlayerId === p.id">
                <div class="w-10 h-10 rounded-full bg-sabios-primary text-white text-sm font-bold
                            flex items-center justify-center">
                  {{ initials(p.name) }}
                </div>
                <div class="flex-1 text-left">
                  <div class="font-semibold text-sabios-primary text-sm">{{ p.name }}</div>
                  @if (p.teamCode) {
                    <div class="text-xs text-sabios-muted inline-flex items-center gap-1.5">
                      <span>{{ p.teamCode | flag }}</span>
                      {{ p.teamCode }}
                    </div>
                  }
                </div>
                @if (topScorerPlayerId === p.id) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitTopScorer()"
            [disabled]="!topScorerPlayerId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar pichichi
          </button>
        }

      </div>
    </ion-content>
  `,
  styles: [`
    .sabios-floating-toolbar { position: absolute; top: 0; left: 0; right: 0; z-index: 30; }
    .sabios-score-input {
      width: 44px;
      height: 44px;
      text-align: center;
      font-size: 22px;
      font-weight: 800;
      color: #0b1d3a;
      background: #f5f7fb;
      border: 2px solid transparent;
      border-radius: 12px;
      outline: none;
      transition: border-color 200ms, background 200ms;
      -moz-appearance: textfield;
    }
    .sabios-score-input:focus { border-color: #f4c95d; background: #fff; }
    .sabios-score-input::-webkit-outer-spin-button,
    .sabios-score-input::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    .sabios-group-chip {
      flex: 1 0 auto;
      min-width: 38px;
      height: 38px;
      border-radius: 10px;
      font-weight: 700;
      color: #94a3b8;
      transition: all 200ms;
    }
    .sabios-group-chip-active {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
    }
    .sabios-search {
      --background: #ffffff;
      --border-radius: 16px;
      --box-shadow: 0 8px 24px rgba(11, 29, 58, 0.10);
      padding: 0;
    }
  `],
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

  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  protected title(): string {
    switch (this.type) {
      case 'match_exact':       return 'Resultados exactos';
      case 'group_winner':      return 'Ganadores de grupo';
      case 'tournament_winner': return 'Ganador del Mundial';
      case 'top_scorer':        return 'Pichichi';
    }
  }

  protected subtitle(): string {
    switch (this.type) {
      case 'match_exact':       return 'Predice los marcadores partido a partido.';
      case 'group_winner':      return 'Acierta 1º y 2º de cada grupo.';
      case 'tournament_winner': return 'El campeón del Mundial 2026.';
      case 'top_scorer':        return 'El máximo goleador del torneo.';
    }
  }

  protected heroIcon(): string {
    switch (this.type) {
      case 'match_exact':       return '🎯';
      case 'group_winner':      return '🅰️';
      case 'tournament_winner': return '🏆';
      case 'top_scorer':        return '⚽';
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
