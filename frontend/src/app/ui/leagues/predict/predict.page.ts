import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { TranslocoService } from '@ngneat/transloco';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { LockedTagComponent } from '@app/ui/shared/components/locked-tag.component';
import { TeamBadgeComponent } from '@app/ui/shared/components/team-badge.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { FlagPipe } from '@app/ui/shared/components/flag.pipe';
import { TeamNamePipe } from '@app/ui/shared/components/team-name.pipe';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { uuid } from '@domain/function/uuid.helper';
import { defer } from '@domain/function/promise.helper';
import { serverTime, formatKickoff, parseServerDate } from '@domain/function/date.helper';
import { monthLockedByKickoff } from '@domain/function/lock.helper';
import { defaultError } from '@domain/function/bus.helper';
import { coinFly } from '@domain/function/animation.helper';
import { groupByPosition, PositionGroup } from '@domain/function/player-position';

import { TournamentApi } from '@domain/service/api/tournament.api';
import { PredictionApi } from '@domain/service/api/prediction.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { Match } from '@domain/model/match.model';
import { Team } from '@domain/model/team.model';
import { Player } from '@domain/model/player.model';
import { League, coinsEnabled } from '@domain/model/league.model';
import { PowerUpApi } from '@domain/service/api/powerup.api';
import { WalletStore } from '@domain/store/wallet.store';
import { POWER_UP_COST } from '@domain/model/powerup.model';
import {
  Prediction, PredictionType, parsePayload, serializePayload,
  MatchExactPayload, GroupWinnerPayload, GroupThirdPayload,
  TournamentWinnerPayload, TopScorerPayload,
  MvpPayload, GoldenGlovePayload, BestYoungPlayerPayload,
  TopAssisterPayload, MatchMvpPayload,
  FinalMatchupPayload, TopScorerTeamPayload, SemifinalistsPayload,
  ThirdPlacePayload, SilverBallPayload, MatchCardsPayload,
  FinalScorePayload,
  LeagueWinnerPayload, LeagueTeamSetPayload, LeagueTablePayload,
  CoachSackedPayload, MonthMvpPayload,
  MonthMvpPick,
  isProOnly, isPlatinumOnly,
} from '@domain/model/prediction.model';
import { PlacePrediction } from '@domain/command/prediction.command';

interface MatchView {
  id: string;
  matchday: string;
  homeTeam: { id: string; code: string; name: string; crestUrl?: string };
  awayTeam: { id: string; code: string; name: string; crestUrl?: string };
  kickoffAt: string;
  status: Match['status'];
  homeGoals?: number;
  awayGoals?: number;
}

const GROUP_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

function matchdayOrder(md: string): number {
  if (!md) return 9999;
  const up = md.toUpperCase();
  const m = up.match(/^MD(\d+)$/);
  if (m) return parseInt(m[1], 10);
  if (up.startsWith('R16')) return 100;
  if (up.startsWith('QF'))  return 200;
  if (up.startsWith('SF'))  return 300;
  if (up === 'FINAL') return 400;
  return 500;
}

function matchdayLabel(md: string): string {
  if (!md) return 'Sin jornada';
  const up = md.toUpperCase();
  const m = up.match(/^MD(\d+)$/);
  if (m) return `Jornada ${m[1]}`;
  if (up.startsWith('R16')) return 'Octavos';
  if (up.startsWith('QF'))  return 'Cuartos';
  if (up.startsWith('SF'))  return 'Semifinales';
  if (up === 'FINAL') return 'Final';
  return md;
}

/**
 * Multi-variant prediction page. The route `:type` decides which form to render:
 *
 *   match_exact (with ?matchId=)  → single fixture, two number inputs.
 *   match_exact (no matchId)      → all upcoming matches grouped by matchday.
 *   group_winner                  → 8 group tabs; per group picks 1st and 2nd team.
 *   tournament_winner             → searchable picker over the 32 teams.
 *   top_scorer                    → searchable picker over all players.
 *
 * Each variant gets its own visual hero so the user always knows which
 * prediction surface they're on.
 */
@Component({
  selector: 'app-predict-page',
  standalone: true,
  imports: [
    CommonModule, FormsModule, IonicModule,
    LockedTagComponent, TeamBadgeComponent, EmptyStateComponent, FlagPipe, TeamNamePipe,
    AppFooterComponent, SabiosHeaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header
      title=""
      [backHref]="leagueId ? ('/leagues/' + leagueId) : '/home/leagues'"
      [transparent]="true">
    </app-sabios-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <!-- Hero band varies per prediction type -->
      <div class="relative overflow-hidden bg-sabios-hero text-white px-6 pt-20 pb-8">
        <div class="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-sabios-accent/25 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-20 -left-16 w-56 h-56 rounded-full bg-blue-500/20 blur-[50px] pointer-events-none"></div>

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

        <!-- match_exact loading shimmer -->
        @if (type === 'match_exact' && singleMatchId && !singleMatch) {
          <div class="rounded-2xl bg-white shadow-sabios-card mt-4 px-4 py-10 text-center text-sabios-muted">
            Cargando partido...
          </div>
        }

        <!-- match_exact (single match via ?matchId=) -->
        @if (type === 'match_exact' && singleMatch) {
          <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden mt-4">
            <div class="px-4 py-2 text-[11px] uppercase tracking-[0.15em]
                        font-semibold text-sabios-muted bg-sabios-bg border-b border-slate-100">
              {{ kickoffLabel(singleMatch) }}
            </div>
            <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-6">
              <!-- Home -->
              <div class="flex flex-col items-center text-center gap-1">
                @if (singleMatch.homeTeam.crestUrl) {
                  <img [src]="singleMatch.homeTeam.crestUrl" alt=""
                       class="w-14 h-14 object-contain" />
                } @else {
                  <span class="text-5xl leading-none">{{ singleMatch.homeTeam.code | flag }}</span>
                }
                <span class="mt-1 text-sm font-extrabold tracking-wider text-sabios-primary">
                  {{ singleMatch.homeTeam.code }}
                </span>
                <span class="text-[10px] text-sabios-muted truncate max-w-[7rem]">
                  {{ singleMatch.homeTeam.code | teamName : singleMatch.homeTeam.name }}
                </span>
              </div>

              <!-- Centre -->
              <div class="flex items-center gap-2 min-w-[140px] justify-center">
                @if (isLockedView(singleMatch)) {
                  <app-locked-tag></app-locked-tag>
                } @else {
                  <input
                    type="number" min="0" max="9" inputmode="numeric"
                    [ngModel]="entryFor(singleMatch.id).home"
                    (ngModelChange)="setHome(singleMatch.id, $event)"
                    class="sabios-score-input sabios-score-input--lg">
                  <span class="text-sabios-muted font-bold text-xl">–</span>
                  <input
                    type="number" min="0" max="9" inputmode="numeric"
                    [ngModel]="entryFor(singleMatch.id).away"
                    (ngModelChange)="setAway(singleMatch.id, $event)"
                    class="sabios-score-input sabios-score-input--lg">
                }
              </div>

              <!-- Away -->
              <div class="flex flex-col items-center text-center gap-1">
                @if (singleMatch.awayTeam.crestUrl) {
                  <img [src]="singleMatch.awayTeam.crestUrl" alt=""
                       class="w-14 h-14 object-contain" />
                } @else {
                  <span class="text-5xl leading-none">{{ singleMatch.awayTeam.code | flag }}</span>
                }
                <span class="mt-1 text-sm font-extrabold tracking-wider text-sabios-primary">
                  {{ singleMatch.awayTeam.code }}
                </span>
                <span class="text-[10px] text-sabios-muted truncate max-w-[7rem]">
                  {{ singleMatch.awayTeam.code | teamName : singleMatch.awayTeam.name }}
                </span>
              </div>
            </div>
          </div>

          @if (!isLockedView(singleMatch)) {
            <button
              type="button"
              (click)="submitSingleMatch(singleMatch)"
              [disabled]="!isSingleMatchReady()"
              class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all
                     disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
              Guardar predicción
            </button>
          }

          <!-- Shield power-up: protect this pick from sabotage (SabiCoins) -->
          @if (coinsOn() && predictionIdForMatch(singleMatch.id)) {
            <button
              type="button"
              (click)="shieldMatch(singleMatch.id, $event)"
              class="mt-3 w-full py-2.5 rounded-2xl bg-white text-sabios-primary ring-1 ring-black/5
                     font-extrabold tracking-wide active:scale-[0.98] transition-all
                     inline-flex items-center justify-center gap-2">
              🛡️ <span>Proteger predicción</span> <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.shield }}
            </button>
          }
        }

        <!-- match_exact (all matches list, only when no specific match was requested) -->
        @if (type === 'match_exact' && !singleMatchId) {
          @if (matches.length === 0) {
            <div class="rounded-3xl bg-white shadow-sabios-card mt-4">
              <app-empty-state icon="football-outline" title="Sin partidos para predecir"></app-empty-state>
            </div>
          } @else {
            <div class="flex flex-col gap-3 mt-3">
              @for (md of orderedMatchdays(); track md) {
                <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
                  <div class="px-4 py-2 text-[11px] uppercase tracking-[0.15em]
                              font-semibold text-sabios-primary bg-sabios-bg border-b border-slate-100">
                    {{ matchdayTitle(md) }}
                  </div>
                  @for (m of matchesByMatchday[md]; track m.id) {
                    <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3 border-t border-slate-100">
                      <div class="flex flex-col items-center text-center">
                        @if (m.homeTeam.crestUrl) {
                          <img [src]="m.homeTeam.crestUrl" alt="" class="w-8 h-8 object-contain" />
                        } @else {
                          <span class="text-3xl">{{ m.homeTeam.code | flag }}</span>
                        }
                        <span class="mt-1 text-xs font-extrabold tracking-wider text-sabios-primary">
                          {{ m.homeTeam.code }}
                        </span>
                      </div>
                      <div class="flex items-center gap-2 min-w-[110px] justify-center">
                        @if (isLockedView(m)) {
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
                      <div class="flex flex-col items-center text-center">
                        @if (m.awayTeam.crestUrl) {
                          <img [src]="m.awayTeam.crestUrl" alt="" class="w-8 h-8 object-contain" />
                        } @else {
                          <span class="text-3xl">{{ m.awayTeam.code | flag }}</span>
                        }
                        <span class="mt-1 text-xs font-extrabold tracking-wider text-sabios-primary">
                          {{ m.awayTeam.code }}
                        </span>
                      </div>
                    </div>
                  }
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
          <div class="flex gap-1.5 p-2 mt-3 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-x-auto">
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

            <div class="grid grid-cols-2 gap-2 mt-5">
              @for (t of groupTeams(selectedGroup); track t.id) {
                <div class="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/8 ring-1 ring-white/10">
                  @if (t.crestUrl) {
                    <img [src]="t.crestUrl" alt="" class="w-5 h-5 object-contain" />
                  } @else {
                    <span class="text-xl">{{ t.code | flag }}</span>
                  }
                  <span class="text-xs font-bold tracking-wider">{{ t.code }}</span>
                  <span class="text-xs text-white/70 truncate">{{ t.code | teamName : t.name }}</span>
                </div>
              }
              @if (groupTeams(selectedGroup).length === 0) {
                <div class="col-span-2 text-center text-white/50 text-sm py-4">
                  Equipos del grupo no disponibles aún.
                </div>
              }
            </div>
          </div>

          @if (groupDeadlineLabel(); as deadline) {
            <div class="mt-3 px-3 py-2 rounded-xl bg-sabios-accent/10 ring-1 ring-sabios-accent/20
                        text-xs text-sabios-primary flex items-center gap-2">
              <ion-icon name="time-outline" class="text-sabios-accent text-base shrink-0"></ion-icon>
              <span>Tienes hasta el {{ deadline }} (primer partido del grupo) para hacer esta predicción.</span>
            </div>
          }

          <!-- 🥇 1º del grupo — card-list picker (consistente con 3º) -->
          <div class="mt-4">
            <div class="px-1 mb-2 text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-accent">
              🥇 1º del Grupo {{ selectedGroup }}
            </div>
            <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
              @if (groupTeams(selectedGroup).length === 0) {
                <div class="px-6 py-8 text-center text-sabios-muted text-sm">
                  Equipos del grupo no disponibles aún.
                </div>
              }
              @for (t of availableFirstTeams(selectedGroup); track t.id) {
                <button
                  type="button"
                  (click)="pickGroupFirst(t.id)"
                  class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                         hover:bg-sabios-bg transition-colors"
                  [class.bg-sabios-bg]="groupFirstTeamId === t.id">
                  @if (t.crestUrl) {
                    <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                  } @else {
                    <span class="text-3xl">{{ t.code | flag }}</span>
                  }
                  <div class="flex-1 text-left">
                    <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                    <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}</div>
                  </div>
                  @if (groupFirstTeamId === t.id) {
                    <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                  } @else {
                    <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                  }
                </button>
              }
            </div>
          </div>

          <!-- 🥈 2º del grupo — card-list, excluyendo el 1º -->
          <div class="mt-5">
            <div class="px-1 mb-2 text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-accent">
              🥈 2º del Grupo {{ selectedGroup }}
            </div>
            <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
              @if (!groupFirstTeamId) {
                <div class="px-6 py-8 text-center text-sabios-muted text-sm">
                  Elige primero el 1º del grupo.
                </div>
              } @else if (availableSecondTeams(selectedGroup).length === 0) {
                <div class="px-6 py-8 text-center text-sabios-muted text-sm">
                  No quedan equipos disponibles.
                </div>
              } @else {
                @for (t of availableSecondTeams(selectedGroup); track t.id) {
                  <button
                    type="button"
                    (click)="groupSecondTeamId = t.id"
                    class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                           hover:bg-sabios-bg transition-colors"
                    [class.bg-sabios-bg]="groupSecondTeamId === t.id">
                    @if (t.crestUrl) {
                      <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                    } @else {
                      <span class="text-3xl">{{ t.code | flag }}</span>
                    }
                    <div class="flex-1 text-left">
                      <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                      <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}</div>
                    </div>
                    @if (groupSecondTeamId === t.id) {
                      <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                    } @else {
                      <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                    }
                  </button>
                }
              }
            </div>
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

        <!-- group_third (PRO/PLATINUM) -->
        @if (type === 'group_third' && league && league.tier !== 'free') {
          <div class="mt-5 rounded-3xl bg-sabios-hero text-white p-6 shadow-sabios-card overflow-hidden relative">
            <div class="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-sabios-accent/20 blur-2xl pointer-events-none"></div>
            <div class="relative flex items-center gap-4">
              <div class="font-display text-8xl font-extrabold bg-sabios-gold bg-clip-text text-transparent leading-none">
                {{ selectedGroup }}
              </div>
              <div class="flex-1">
                <p class="text-[11px] uppercase tracking-[0.15em] text-sabios-accent font-bold">3º del grupo</p>
                <p class="text-sm text-white/70 mt-0.5">Elige el equipo que terminará tercero.</p>
              </div>
            </div>
          </div>

          @if (groupDeadlineLabel(); as deadline) {
            <div class="mt-3 px-3 py-2 rounded-xl bg-sabios-accent/10 ring-1 ring-sabios-accent/20
                        text-xs text-sabios-primary flex items-center gap-2">
              <ion-icon name="time-outline" class="text-sabios-accent text-base shrink-0"></ion-icon>
              <span>Tienes hasta el {{ deadline }} (primer partido del grupo) para hacer esta predicción.</span>
            </div>
          }

          <div class="rounded-3xl bg-white shadow-sabios-card mt-4 ring-1 ring-black/5 overflow-hidden">
            @if (groupTeams(selectedGroup).length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                Equipos del grupo no disponibles aún.
              </div>
            }
            @if (availableThirdTeams(selectedGroup).length === 0 && groupTeams(selectedGroup).length > 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                Antes de elegir el 3º, predice 1º y 2º del grupo.
              </div>
            }
            @for (t of availableThirdTeams(selectedGroup); track t.id) {
              <button
                type="button"
                (click)="groupThirdTeamId = t.id"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="groupThirdTeamId === t.id">
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}</div>
                </div>
                @if (groupThirdTeamId === t.id) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>

          <button
            type="button"
            (click)="submitGroupThird()"
            [disabled]="!groupThirdTeamId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar 3º del Grupo {{ selectedGroup }}
          </button>
        }

        <!-- tournament_winner -->
        @if (type === 'tournament_winner') {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto">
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
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}@if (t.groupKey) { · Grupo {{ t.groupKey }} }</div>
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
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto">
            @if (filteredPlayers().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay jugadores disponibles aún.
              </div>
            }
            @for (g of filteredPlayerGroups(); track g.bucket) {
              <div class="px-4 pt-3 pb-1 bg-sabios-bg/60 border-t border-slate-100 first:border-t-0
                          text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-muted">
                {{ positionLabel(g.bucket) }}
              </div>
              @for (p of g.players; track p.id) {
                <button
                  type="button"
                  (click)="topScorerPlayerId = p.id"
                  class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100
                         hover:bg-sabios-bg transition-colors"
                  [class.bg-sabios-bg]="topScorerPlayerId === p.id">
                  <div class="w-10 h-10 rounded-full bg-sabios-primary text-white text-sm font-bold
                              flex items-center justify-center">
                    {{ initials(p.name) }}
                  </div>
                  <div class="flex-1 text-left">
                    <div class="font-semibold text-sabios-primary text-sm">{{ p.name }}</div>
                    @if (teamCodeFor(p.teamId)) {
                      <div class="text-xs text-sabios-muted inline-flex items-center gap-1.5">
                        @if (teamCrestFor(p.teamId)) {
                          <img [src]="teamCrestFor(p.teamId)" alt="" class="w-5 h-5 object-contain" />
                        } @else {
                          <span>{{ teamCodeFor(p.teamId) | flag }}</span>
                        }
                        {{ teamCodeFor(p.teamId) }}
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

        <!-- Player picker (mvp / golden_glove / top_assister / match_mvp) -->
        @if (isPlayerPickerType() && league && league.tier !== 'free') {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="playerQuery" placeholder="Busca jugador..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto">
            @if (filteredPlayers().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay jugadores disponibles aún.
              </div>
            }
            @for (g of filteredPlayerGroups(); track g.bucket) {
              <div class="px-4 pt-3 pb-1 bg-sabios-bg/60 border-t border-slate-100 first:border-t-0
                          text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-muted">
                {{ positionLabel(g.bucket) }}
              </div>
              @for (p of g.players; track p.id) {
                <button
                  type="button"
                  (click)="proPlayerId = p.id"
                  class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100
                         hover:bg-sabios-bg transition-colors"
                  [class.bg-sabios-bg]="proPlayerId === p.id">
                  <div class="w-10 h-10 rounded-full bg-sabios-primary text-white text-sm font-bold
                              flex items-center justify-center">
                    {{ initials(p.name) }}
                  </div>
                  <div class="flex-1 text-left">
                    <div class="font-semibold text-sabios-primary text-sm">{{ p.name }}</div>
                    @if (teamCodeFor(p.teamId)) {
                      <div class="text-xs text-sabios-muted inline-flex items-center gap-1.5">
                        @if (teamCrestFor(p.teamId)) {
                          <img [src]="teamCrestFor(p.teamId)" alt="" class="w-5 h-5 object-contain" />
                        } @else {
                          <span>{{ teamCodeFor(p.teamId) | flag }}</span>
                        }
                        {{ teamCodeFor(p.teamId) }}
                      </div>
                    }
                  </div>
                  @if (proPlayerId === p.id) {
                    <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                  } @else {
                    <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                  }
                </button>
              }
            }
          </div>
          <button
            type="button"
            (click)="submitProPlayer()"
            [disabled]="!proPlayerId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            {{ proSubmitLabel() }}
          </button>
        }

        <!-- final_matchup (FREE) — two team pickers, order-independent -->
        @if (type === 'final_matchup' && !isTypeLockedForTier()) {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="grid grid-cols-2 gap-2 mt-2 px-1">
            <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-3 text-center">
              <p class="text-[11px] uppercase tracking-wider text-sabios-muted font-bold">Finalista A</p>
              @if (finalMatchupTeamA(); as t) {
                <div class="mt-1 flex flex-col items-center">
                  @if (t.crestUrl) {
                    <img [src]="t.crestUrl" alt="" class="w-11 h-11 object-contain" />
                  } @else {
                    <span class="text-4xl">{{ t.code | flag }}</span>
                  }
                  <span class="font-extrabold text-sabios-primary text-sm tracking-wider mt-0.5">{{ t.code }}</span>
                  <span class="text-[10px] text-sabios-muted truncate max-w-[8rem]">{{ t.code | teamName : t.name }}</span>
                </div>
              } @else {
                <div class="mt-1 text-sabios-muted text-xs py-3">Sin elegir</div>
              }
            </div>
            <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-3 text-center">
              <p class="text-[11px] uppercase tracking-wider text-sabios-muted font-bold">Finalista B</p>
              @if (finalMatchupTeamB(); as t) {
                <div class="mt-1 flex flex-col items-center">
                  @if (t.crestUrl) {
                    <img [src]="t.crestUrl" alt="" class="w-11 h-11 object-contain" />
                  } @else {
                    <span class="text-4xl">{{ t.code | flag }}</span>
                  }
                  <span class="font-extrabold text-sabios-primary text-sm tracking-wider mt-0.5">{{ t.code }}</span>
                  <span class="text-[10px] text-sabios-muted truncate max-w-[8rem]">{{ t.code | teamName : t.name }}</span>
                </div>
              } @else {
                <div class="mt-1 text-sabios-muted text-xs py-3">Sin elegir</div>
              }
            </div>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto mt-2">
            @if (filteredTeams().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay equipos disponibles aún.
              </div>
            }
            @for (t of filteredTeams(); track t.id) {
              <button
                type="button"
                (click)="toggleFinalMatchup(t.id)"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="isFinalMatchupPicked(t.id)">
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}@if (t.groupKey) { · Grupo {{ t.groupKey }} }</div>
                </div>
                @if (isFinalMatchupPicked(t.id)) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitFinalMatchup()"
            [disabled]="!finalMatchupReady()"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar finalistas
          </button>
        }

        <!-- top_scorer_team (FREE) — single team picker -->
        @if (type === 'top_scorer_team' && !isTypeLockedForTier()) {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto">
            @if (filteredTeams().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay equipos disponibles aún.
              </div>
            }
            @for (t of filteredTeams(); track t.id) {
              <button
                type="button"
                (click)="topScorerTeamPickId = t.id"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="topScorerTeamPickId === t.id">
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}@if (t.groupKey) { · Grupo {{ t.groupKey }} }</div>
                </div>
                @if (topScorerTeamPickId === t.id) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitTopScorerTeam()"
            [disabled]="!topScorerTeamPickId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar selección del Pichichi
          </button>
        }

        <!-- semifinalists (PRO/PLATINUM) — multi-select up to 4 -->
        @if (type === 'semifinalists' && !isTypeLockedForTier()) {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 px-4 py-3 mt-2
                      flex items-center justify-between">
            <span class="text-sm font-bold text-sabios-primary">Selecciona 4 equipos</span>
            <span class="text-sm font-extrabold text-sabios-accent">{{ semiTeamIds.length }}/4</span>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto mt-2">
            @if (filteredTeams().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay equipos disponibles aún.
              </div>
            }
            @for (t of filteredTeams(); track t.id) {
              <button
                type="button"
                (click)="toggleSemifinalist(t.id)"
                [disabled]="!isSemifinalistPicked(t.id) && semiTeamIds.length >= 4"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                [class.bg-sabios-bg]="isSemifinalistPicked(t.id)">
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}@if (t.groupKey) { · Grupo {{ t.groupKey }} }</div>
                </div>
                @if (isSemifinalistPicked(t.id)) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitSemifinalists()"
            [disabled]="semiTeamIds.length !== 4"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar semifinalistas
          </button>
        }

        <!-- third_place (PLATINUM) — single team picker -->
        @if (type === 'third_place' && !isTypeLockedForTier()) {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto">
            @if (filteredTeams().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay equipos disponibles aún.
              </div>
            }
            @for (t of filteredTeams(); track t.id) {
              <button
                type="button"
                (click)="thirdPlaceTeamId = t.id"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="thirdPlaceTeamId === t.id">
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}@if (t.groupKey) { · Grupo {{ t.groupKey }} }</div>
                </div>
                @if (thirdPlaceTeamId === t.id) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitThirdPlace()"
            [disabled]="!thirdPlaceTeamId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar tercer lugar
          </button>
        }

        <!-- silver_ball (PLATINUM) — player picker for 2nd best player -->
        @if (type === 'silver_ball' && !isTypeLockedForTier()) {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="playerQuery" placeholder="Busca jugador..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto">
            @if (filteredPlayers().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay jugadores disponibles aún.
              </div>
            }
            @for (p of filteredPlayers(); track p.id) {
              <button
                type="button"
                (click)="silverBallPlayerId = p.id"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="silverBallPlayerId === p.id">
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm">{{ p.name }}</div>
                  <div class="text-xs text-sabios-muted inline-flex items-center gap-1.5">
                    @if (teamCrestFor(p.teamId)) {
                      <img [src]="teamCrestFor(p.teamId)" alt="" class="w-5 h-5 object-contain" />
                    }
                    {{ teamCodeFor(p.teamId) }}
                  </div>
                </div>
                @if (silverBallPlayerId === p.id) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitSilverBall()"
            [disabled]="!silverBallPlayerId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar Balon de Plata
          </button>
        }

        <!-- final_score (PLATINUM-only) — two number inputs -->
        @if (type === 'final_score' && !isTypeLockedForTier()) {
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 px-6 py-8 mt-4">
            <p class="text-[11px] uppercase tracking-wider text-sabios-muted font-bold text-center">
              Marcador exacto de la gran final
            </p>
            <div class="mt-5 flex items-center justify-center gap-3">
              <div class="flex flex-col items-center">
                <span class="text-[10px] uppercase tracking-wider text-sabios-muted font-bold">Local</span>
                <input
                  type="number" min="0" max="20" inputmode="numeric"
                  [(ngModel)]="finalHomeGoals"
                  class="sabios-score-input sabios-score-input--lg mt-1">
              </div>
              <span class="text-sabios-muted font-bold text-2xl">–</span>
              <div class="flex flex-col items-center">
                <span class="text-[10px] uppercase tracking-wider text-sabios-muted font-bold">Visitante</span>
                <input
                  type="number" min="0" max="20" inputmode="numeric"
                  [(ngModel)]="finalAwayGoals"
                  class="sabios-score-input sabios-score-input--lg mt-1">
              </div>
            </div>
            <p class="text-xs text-sabios-muted mt-4 text-center">
              El orden importa: local/visitante coincide con el equipo local de la final.
            </p>
          </div>
          <button
            type="button"
            (click)="submitFinalScore()"
            [disabled]="!isFinalScoreReady()"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar marcador de la final
          </button>
        }

        <!-- League single-team globals (campeón / 2º / 3º) — single team picker -->
        @if (isLeagueSingleTeamType() && !isTypeLockedForTier()) {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto">
            @if (filteredTeams().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay equipos disponibles aún.
              </div>
            }
            @for (t of filteredTeams(); track t.id) {
              <button
                type="button"
                (click)="leagueTeamId = t.id"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="leagueTeamId === t.id">
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}</div>
                </div>
                @if (leagueTeamId === t.id) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitLeagueSingleTeam()"
            [disabled]="!leagueTeamId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar predicción
          </button>
        }

        <!-- League team-set globals (Europa / Conference / descenso) — multi-select -->
        @if (isLeagueTeamSetType() && !isTypeLockedForTier()) {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 px-4 py-3 mt-2
                      flex items-center justify-between">
            <span class="text-sm font-bold text-sabios-primary">{{ leagueTeamSetHint() }}</span>
            <span class="text-sm font-extrabold text-sabios-accent">{{ leagueTeamSetCount() }}/{{ leagueTeamSetMax() }}</span>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto mt-2">
            @if (filteredTeams().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay equipos disponibles aún.
              </div>
            }
            @for (t of filteredTeams(); track t.id) {
              <button
                type="button"
                (click)="toggleLeagueTeamSet(t.id)"
                [disabled]="!isLeagueTeamSetPicked(t.id) && leagueTeamSetCount() >= leagueTeamSetMax()"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                [class.bg-sabios-bg]="isLeagueTeamSetPicked(t.id)">
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}</div>
                </div>
                @if (isLeagueTeamSetPicked(t.id)) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitLeagueTeamSet()"
            [disabled]="!leagueTeamSetReady()"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar predicción
          </button>
        }

        <!-- coach_sacked (PLATINUM) — single team picker -->
        @if (type === 'coach_sacked' && !isTypeLockedForTier()) {
          <div class="mt-3">
            <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                           class="sabios-search"></ion-searchbar>
          </div>
          <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[50vh] overflow-y-auto">
            @if (filteredTeams().length === 0) {
              <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                No hay equipos disponibles aún.
              </div>
            }
            @for (t of filteredTeams(); track t.id) {
              <button
                type="button"
                (click)="coachTeamId = t.id"
                class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                       hover:bg-sabios-bg transition-colors"
                [class.bg-sabios-bg]="coachTeamId === t.id">
                @if (t.crestUrl) {
                  <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                } @else {
                  <span class="text-3xl">{{ t.code | flag }}</span>
                }
                <div class="flex-1 text-left">
                  <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                  <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}</div>
                </div>
                @if (coachTeamId === t.id) {
                  <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                } @else {
                  <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                }
              </button>
            }
          </div>
          <button
            type="button"
            (click)="submitCoachSacked()"
            [disabled]="!coachTeamId"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar destituido
          </button>
        }

        <!-- league_table (PLATINUM) — order the whole final standings, 1º → último -->
        @if (type === 'league_table' && !isTypeLockedForTier()) {
          <!-- Progress + reset/undo -->
          <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 px-4 py-3 mt-3
                      flex items-center justify-between gap-2">
            <span class="text-sm font-bold text-sabios-primary">Ordena del 1º al último</span>
            <span class="text-sm font-extrabold text-sabios-accent">{{ leagueTableIds.length }}/{{ teams.length }}</span>
          </div>

          @if (leagueTableOrdered().length > 0) {
            <div class="flex items-center justify-end gap-2 mt-2 px-1">
              <button
                type="button"
                (click)="undoLeagueTable()"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white ring-1 ring-black/5
                       text-xs font-bold text-sabios-primary active:scale-95 transition-all">
                <ion-icon name="arrow-undo"></ion-icon> Deshacer
              </button>
              <button
                type="button"
                (click)="resetLeagueTable()"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white ring-1 ring-black/5
                       text-xs font-bold text-sabios-danger active:scale-95 transition-all">
                <ion-icon name="refresh"></ion-icon> Reiniciar
              </button>
            </div>
          }

          <!-- Already placed — the live standings, numbered 1..n -->
          @if (leagueTableOrdered().length > 0) {
            <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden mt-2">
              @for (t of leagueTableOrdered(); track t.id) {
                <div class="w-full flex items-center gap-3 px-4 py-2.5 border-t border-slate-100 first:border-t-0">
                  <span class="w-7 h-7 shrink-0 rounded-full bg-sabios-gold text-sabios-primary
                               text-xs font-extrabold flex items-center justify-center">
                    {{ leagueTablePosition(t.id) }}
                  </span>
                  @if (t.crestUrl) {
                    <img [src]="t.crestUrl" alt="" class="w-7 h-7 object-contain" />
                  } @else {
                    <span class="text-2xl leading-none">{{ t.code | flag }}</span>
                  }
                  <div class="flex-1 text-left min-w-0">
                    <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                    <div class="text-xs text-sabios-muted truncate">{{ t.code | teamName : t.name }}</div>
                  </div>
                  <button
                    type="button"
                    (click)="removeLeagueTable(t.id)"
                    class="text-sabios-muted hover:text-sabios-danger active:scale-90 transition-all p-1">
                    <ion-icon name="close-circle" class="text-xl"></ion-icon>
                  </button>
                </div>
              }
            </div>
          }

          <!-- Remaining teams to place (tap to append to the next position) -->
          @if (leagueTableRemaining().length > 0) {
            <div class="mt-3">
              <ion-searchbar [(ngModel)]="teamQuery" placeholder="Busca equipo..."
                             class="sabios-search"></ion-searchbar>
            </div>
            <div class="px-1 mb-1 mt-1 text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-accent">
              Siguiente: {{ leagueTableIds.length + 1 }}º
            </div>
            <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[45vh] overflow-y-auto">
              @if (teams.length === 0) {
                <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                  No hay equipos disponibles aún.
                </div>
              }
              @for (t of leagueTableRemaining(); track t.id) {
                <button
                  type="button"
                  (click)="pickLeagueTable(t.id)"
                  class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                         hover:bg-sabios-bg transition-colors">
                  @if (t.crestUrl) {
                    <img [src]="t.crestUrl" alt="" class="w-8 h-8 object-contain" />
                  } @else {
                    <span class="text-3xl">{{ t.code | flag }}</span>
                  }
                  <div class="flex-1 text-left">
                    <div class="font-extrabold text-sabios-primary text-sm tracking-wider">{{ t.code }}</div>
                    <div class="text-xs text-sabios-muted">{{ t.code | teamName : t.name }}</div>
                  </div>
                  <ion-icon name="add-circle" class="text-2xl text-sabios-accent"></ion-icon>
                </button>
              }
            </div>
          }

          <button
            type="button"
            (click)="submitLeagueTable()"
            [disabled]="!leagueTableReady()"
            class="mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            Guardar clasificación
          </button>
        }

        <!-- month_mvp (PLATINUM) — month selector + player picker -->
        @if (type === 'month_mvp' && !isTypeLockedForTier()) {
          <div class="mt-3 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 px-3 py-2">
            <p class="px-1 mb-1 text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-accent">
              Mes
            </p>
            @if (seasonMonths().length === 0) {
              <p class="px-1 py-2 text-sm text-sabios-muted">Elige un mes</p>
            } @else {
              <div class="flex gap-1.5 overflow-x-auto pt-1.5 pb-2.5">
                @for (mo of seasonMonths(); track mo.key) {
                  <button
                    type="button"
                    (click)="onMonthChange(mo.key)"
                    [class.sabios-group-chip-active]="selectedMonth === mo.key"
                    [class.opacity-50]="isMonthLockedYet(mo.key)"
                    [class.ring-1]="selectedMonth !== mo.key"
                    [class.ring-slate-200]="selectedMonth !== mo.key"
                    class="sabios-group-chip whitespace-nowrap px-3 text-xs inline-flex items-center gap-1 dark:ring-slate-700">
                    @if (isMonthLockedYet(mo.key)) {
                      <ion-icon name="lock-closed" class="text-[11px]"></ion-icon>
                    } @else if (hasMonthPick(mo.key)) {
                      <ion-icon name="checkmark-circle" class="text-[12px] text-sabios-success"></ion-icon>
                    }
                    {{ mo.label }}
                  </button>
                }
              </div>
            }
          </div>

          @if (selectedMonth) {
            @if (isMonthLockedYet(selectedMonth)) {
              <!-- LOCKED month: editing closed → reveal every member's pick -->
              <div class="mt-3 px-3 py-2 rounded-xl bg-sabios-muted/10 ring-1 ring-black/5
                          text-xs text-sabios-muted flex items-center gap-2">
                <ion-icon name="lock-closed" class="text-base shrink-0"></ion-icon>
                <span>{{ t('predictions.lockedHint') }}</span>
              </div>
              <div class="mt-3 rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
                @if (monthMvpReveal.length === 0) {
                  <div class="px-6 py-8 text-center text-sabios-muted text-sm">
                    {{ t('predictions.noPredictions') }}
                  </div>
                }
                @for (pick of monthMvpReveal; track pick.userId) {
                  <div class="flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0">
                    <div class="w-10 h-10 rounded-full bg-sabios-primary text-white text-sm font-bold
                                flex items-center justify-center overflow-hidden">
                      @if (pick.avatarUrl) {
                        <img [src]="pick.avatarUrl" alt="" class="w-full h-full object-cover" />
                      } @else {
                        {{ initials(pick.displayName) }}
                      }
                    </div>
                    <div class="flex-1 text-left">
                      <div class="font-semibold text-sabios-primary text-sm">{{ pick.displayName }}</div>
                      <div class="text-xs text-sabios-muted">{{ monthPickPlayerName(pick) }}</div>
                    </div>
                    @if (pick.isJoker) {
                      <span class="text-xs font-bold text-sabios-gold">🃏 ×2</span>
                    }
                  </div>
                }
              </div>
            } @else {
              <!-- OPEN month: deadline note (first match of the month) + picker -->
              @if (monthDeadlineNote(selectedMonth); as note) {
                <div class="mt-3 px-3 py-2 rounded-xl bg-sabios-accent/10 ring-1 ring-sabios-accent/20
                            text-xs text-sabios-primary flex items-center gap-2">
                  <ion-icon name="time-outline" class="text-sabios-accent text-base shrink-0"></ion-icon>
                  <span>{{ note }}</span>
                </div>
              }
              @if (monthMvpPlayerName(); as chosen) {
                <div class="mt-3 px-3 py-2 rounded-xl bg-sabios-gold/15 ring-1 ring-sabios-gold/30
                            text-xs text-sabios-primary flex items-center gap-2">
                  <ion-icon name="checkmark-circle" class="text-sabios-success text-base shrink-0"></ion-icon>
                  <span>Tu elección: <span class="font-bold">{{ chosen }}</span></span>
                </div>
              }
              <div class="mt-3">
                <ion-searchbar [(ngModel)]="playerQuery" placeholder="Busca jugador..."
                               class="sabios-search"></ion-searchbar>
              </div>
              <div class="rounded-3xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden max-h-[38vh] overflow-y-auto">
                @if (filteredPlayers().length === 0) {
                  <div class="px-6 py-10 text-center text-sabios-muted text-sm">
                    No hay jugadores disponibles aún.
                  </div>
                }
                @for (g of filteredPlayerGroups(); track g.bucket) {
                  <div class="px-4 pt-3 pb-1 bg-sabios-bg/60 border-t border-slate-100 first:border-t-0
                              text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-muted">
                    {{ positionLabel(g.bucket) }}
                  </div>
                  @for (p of g.players; track p.id) {
                    <button
                      type="button"
                      (click)="monthMvpPlayerId = p.id"
                      class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100
                             hover:bg-sabios-bg transition-colors"
                      [class.bg-sabios-bg]="monthMvpPlayerId === p.id">
                      <div class="w-10 h-10 rounded-full bg-sabios-primary text-white text-sm font-bold
                                  flex items-center justify-center">
                        {{ initials(p.name) }}
                      </div>
                      <div class="flex-1 text-left">
                        <div class="font-semibold text-sabios-primary text-sm">{{ p.name }}</div>
                        @if (teamCodeFor(p.teamId)) {
                          <div class="text-xs text-sabios-muted inline-flex items-center gap-1.5">
                            @if (teamCrestFor(p.teamId)) {
                              <img [src]="teamCrestFor(p.teamId)" alt="" class="w-5 h-5 object-contain" />
                            } @else {
                              <span>{{ teamCodeFor(p.teamId) | flag }}</span>
                            }
                            {{ teamCodeFor(p.teamId) }}
                          </div>
                        }
                      </div>
                      @if (monthMvpPlayerId === p.id) {
                        <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                      } @else {
                        <span class="w-6 h-6 rounded-full ring-2 ring-slate-200"></span>
                      }
                    </button>
                  }
                }
              </div>
              <button
                type="button"
                (click)="submitMonthMvp()"
                [disabled]="!monthMvpPlayerId"
                class="sticky bottom-3 z-10 mt-5 w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                       font-extrabold tracking-wide shadow-sabios-glow
                       hover:brightness-105 active:scale-[0.98] transition-all
                       disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
                Guardar MVP del mes
              </button>
            }
          }
        }

        <!-- PRO/PLATINUM-only types: locked notice when the league tier is insufficient -->
        @if (isTypeLockedForTier()) {
          <div class="rounded-3xl bg-white shadow-sabios-card mt-4 px-6 py-10 text-center">
            <div class="text-4xl mb-2">🔒</div>
            @if (isPlatinumType()) {
              <h2 class="font-display text-lg font-extrabold text-sabios-primary">Solo Liga PLATINUM</h2>
              <p class="text-sm text-sabios-muted mt-1">
                Esta predicción está disponible solo en Liga PLATINUM.
              </p>
            } @else {
              <h2 class="font-display text-lg font-extrabold text-sabios-primary">Solo Liga PRO</h2>
              <p class="text-sm text-sabios-muted mt-1">
                Esta predicción está disponible en Liga PRO y PLATINUM.
              </p>
            }
            <button
              type="button"
              (click)="goUpgrade()"
              class="mt-5 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl
                     bg-sabios-gold text-sabios-primary font-extrabold tracking-wide
                     shadow-sabios-glow hover:brightness-105 active:scale-[0.98] transition-all">
              <ion-icon name="sparkles"></ion-icon>
              {{ isPlatinumType() ? 'Activar PLATINUM' : 'Activar PRO' }}
            </button>
          </div>
        }

      </div>
      <div class="h-24"></div>
    </ion-content>
    <app-footer active="leagues"></app-footer>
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
      transition: border-color var(--sb-dur-base) var(--sb-ease-out),
                  background var(--sb-dur-base) var(--sb-ease-out),
                  box-shadow var(--sb-dur-base) var(--sb-ease-out),
                  transform var(--sb-dur-fast) var(--sb-ease-out);
      -moz-appearance: textfield;
    }
    .sabios-score-input--lg {
      width: 64px;
      height: 64px;
      font-size: 32px;
    }
    /* Premium focus: gold border + soft halo + a subtle lift so the field the
     * user is typing into feels alive. Transform/box-shadow only; this is a
     * single focused element (never in a scrolling list) so the halo is cheap. */
    .sabios-score-input:focus {
      border-color: #f4c95d;
      background: #fff;
      box-shadow: 0 0 0 4px rgba(244, 201, 93, 0.18), var(--sb-glow-gold);
      transform: scale(1.06);
    }
    :host-context(.dark) .sabios-score-input {
      background: rgba(255, 255, 255, 0.06);
      color: #f5f7fb;
    }
    :host-context(.dark) .sabios-score-input:focus {
      background: rgba(255, 255, 255, 0.12);
      box-shadow: 0 0 0 4px rgba(244, 201, 93, 0.22), var(--sb-glow-gold);
    }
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
      background: var(--sb-grad-gold);
      color: #0b1d3a;
      box-shadow: var(--sb-glow-gold), var(--sb-inset-hi);
    }
    .sabios-search {
      --background: #ffffff;
      --color: #0b1d3a;
      --placeholder-color: #7a8aa3;
      --icon-color: #7a8aa3;
      --border-radius: 16px;
      --box-shadow: 0 8px 24px rgba(11, 29, 58, 0.10);
      padding: 0;
    }
  `],
})
export class PredictPage extends BasePage implements OnInit {
  private readonly tournamentApi = inject(TournamentApi);
  private readonly predictionApi = inject(PredictionApi);
  private readonly leagueApi = inject(LeagueApi);
  private readonly powerUpApi = inject(PowerUpApi);
  private readonly walletStore = inject(WalletStore);
  private readonly transloco = inject(TranslocoService);

  /** Display-only power-up costs (authoritative debit is server-side). */
  protected readonly POWER_UP_COST = POWER_UP_COST;

  public leagueId: string | null = null;
  public type: PredictionType = 'match_exact';

  // league context (for PRO gating)
  public league: League | null = null;

  // Raw (all-competition) data straight from the stores; `teams`/`players`/
  // `allMatches` below are the league-competition-scoped views derived from
  // these in rescopeData() so a club league never shows WC entities (and vice
  // versa). All competitions coexist in the stores; we just filter per league.
  private rawTeams: Team[] = [];
  private rawPlayers: Player[] = [];
  private rawMatches: Match[] = [];

  // match_exact
  private allMatches: Match[] = [];
  public matches: MatchView[] = [];
  public matchesByMatchday: Record<string, MatchView[]> = {};
  public singleMatchId: string | null = null;
  public singleMatch: MatchView | null = null;
  public matchPredictions: Record<string, { home: number | null; away: number | null }> = {};

  // group_winner
  public readonly groups = GROUP_KEYS;
  public teams: Team[] = [];
  public selectedGroup: string = 'A';
  public groupFirstTeamId: string | null = null;
  public groupSecondTeamId: string | null = null;

  // group_third (PRO/PLATINUM)
  public groupThirdTeamId: string | null = null;

  // tournament_winner
  public teamQuery = '';
  public winnerTeamId: string | null = null;

  // top_scorer
  public players: Player[] = [];
  public playerQuery = '';
  public topScorerPlayerId: string | null = null;

  // PRO player-picker types (mvp / golden_glove / top_assister / match_mvp / best_young_player)
  public proPlayerId: string | null = null;

  // final_matchup (FREE) — order-independent pair of finalists
  public finalMatchupAId: string | null = null;
  public finalMatchupBId: string | null = null;

  // top_scorer_team (FREE) — team of the Pichichi
  public topScorerTeamPickId: string | null = null;

  // semifinalists (PRO/PLATINUM) — up to 4 teams, order-independent
  public semiTeamIds: string[] = [];

  // third_place (PLATINUM) — team that finishes 3rd
  public thirdPlaceTeamId: string | null = null;

  // silver_ball (PLATINUM) — 2nd best player
  public silverBallPlayerId: string | null = null;

  // final_score (PLATINUM-only)
  public finalHomeGoals: number | null = null;
  public finalAwayGoals: number | null = null;

  // --- Club competition (PD/CL) season globals -----------------------------
  // Single-team league globals (league_winner / league_runner_up / league_third).
  public leagueTeamId: string | null = null;
  // Team-set league globals (league_europa ≤2 / league_conference =1 / league_relegation =3).
  public leagueTeamSetIds: string[] = [];
  // coach_sacked — single team.
  public coachTeamId: string | null = null;
  // month_mvp — month key "YYYY-MM" + player.
  public selectedMonth: string | null = null;
  public monthMvpPlayerId: string | null = null;
  // league_table — full ordered final standings (1st → last), in pick order.
  public leagueTableIds: string[] = [];

  // my predictions in this league
  public myPredictions: Prediction[] = [];

  public ngOnInit(): void {
    this.leagueId = this.paramOrNull('id');
    const t = this.paramOrNull('type') ?? 'match_exact';
    this.type = this.parseType(t);

    // React to ?group= / ?matchId= changes even when Ionic keeps this page
    // cached and the user re-navigates with a different group from the
    // league detail (otherwise selectedGroup stays at whatever they had
    // before — the reported bug).
    this.subscribe(this.route.queryParamMap, (q) => {
      const queryGroup = q.get('group');
      if (queryGroup && this.groups.includes(queryGroup)) {
        if (this.selectedGroup !== queryGroup) {
          this.selectedGroup = queryGroup;
          // Reset the per-group state so the picker doesn't show stale picks
          // from the previously-selected group.
          this.groupFirstTeamId = null;
          this.groupSecondTeamId = null;
          this.groupThirdTeamId = null;
          this.hydrateFromPredictions();
        }
      }
      const qMatchId = q.get('matchId');
      if (qMatchId !== this.singleMatchId) {
        this.singleMatchId = qMatchId;
        this.rebuildMatchViews();
      }
    });

    if (this.leagueId) {
      this.subscribe(this.leagueApi.byId$(this.leagueId), (l) => {
        this.league = l;
        this.rescopeData();
      });
      this.subscribe(this.predictionApi.byLeague$(this.leagueId), (preds) => {
        this.myPredictions = preds;
        this.hydrateFromPredictions();
      });
      defer(async () => {
        try {
          await this.leagueApi.fetchById(this.leagueId!);
        } catch (err: unknown) {
          const status = (err as { status?: number })?.status;
          if (status === 403 || status === 404) {
            await this.router.navigate(['/home/leagues']);
          }
        }
      });
    }

    this.subscribe(this.tournamentApi.teams$(), (teams) => {
      this.rawTeams = teams;
      this.rescopeData();
    });
    this.subscribe(this.tournamentApi.matches$(), (matches) => {
      this.rawMatches = matches;
      this.rescopeData();
    });
    this.subscribe(this.tournamentApi.players$(), (p) => {
      this.rawPlayers = p;
      this.rescopeData();
    });

    defer(async () => {
      try {
        const tasks: Array<Promise<unknown>> = [
          this.tournamentApi.fetchTeams(),
          this.tournamentApi.fetchMatches(),
          this.tournamentApi.fetchPlayers(),
        ];
        if (this.leagueId) {
          tasks.push(this.predictionApi.fetchForLeague(this.leagueId));
        }
        await Promise.all(tasks);
      } catch {
        // Network errors get surfaced by ApiClient; ignore here.
      }
    });
  }

  /**
   * Re-derive the league-scoped `teams` / `players` / `allMatches` from the raw
   * all-competition stores, keeping only the entities of THIS league's
   * competition (WC vs PD vs CL). Called whenever the raw data or the league
   * loads. With no competition resolved yet we fall back to the raw data.
   */
  private rescopeData(): void {
    const code = this.league?.competitionCode;
    this.teams = code ? this.rawTeams.filter((t) => t.competitionCode === code) : this.rawTeams;
    // No cross-competition leak: until the league's competition is known, show
    // NO players rather than the full WC+PD+CL roster (which let users pick a
    // World Cup player in a LaLiga league during the initial load race).
    this.players = code ? this.rawPlayers.filter((p) => p.competitionCode === code) : [];
    this.allMatches = code
      ? this.rawMatches.filter((m) => (m.competitionCode ?? 'WC') === code)
      : this.rawMatches;
    this.rebuildMatchViews();
  }

  private rebuildMatchViews(): void {
    const teams = this.teams;
    if (teams.length === 0 || this.allMatches.length === 0) {
      this.matches = [];
      this.matchesByMatchday = {};
      this.singleMatch = null;
      return;
    }
    const byId = new Map(teams.map((t) => [t.id, t]));
    const views: MatchView[] = this.allMatches.map((m) => ({
      id: m.id,
      matchday: m.matchday,
      kickoffAt: m.kickoffAt,
      status: m.status,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      homeTeam: { id: m.homeTeamId, code: byId.get(m.homeTeamId)?.code ?? '', name: byId.get(m.homeTeamId)?.name ?? '', crestUrl: byId.get(m.homeTeamId)?.crestUrl },
      awayTeam: { id: m.awayTeamId, code: byId.get(m.awayTeamId)?.code ?? '', name: byId.get(m.awayTeamId)?.name ?? '', crestUrl: byId.get(m.awayTeamId)?.crestUrl },
    }));
    views.sort((a, b) => new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime());
    this.matches = views;

    const grouped: Record<string, MatchView[]> = {};
    for (const v of views) {
      const k = v.matchday || 'OTHER';
      (grouped[k] ??= []).push(v);
    }
    this.matchesByMatchday = grouped;

    this.singleMatch = this.singleMatchId
      ? views.find((v) => v.id === this.singleMatchId) ?? null
      : null;

    for (const m of this.matches) {
      this.matchPredictions[m.id] ??= { home: null, away: null };
    }
    // month_mvp: default the selector to the first season month once fixtures load.
    if (this.type === 'month_mvp' && !this.selectedMonth) {
      const months = this.seasonMonths();
      if (months.length > 0) {
        this.selectedMonth = months[0].key;
        // If the default month is already locked, load its reveal.
        if (this.isMonthLockedYet(this.selectedMonth)) {
          void this.loadMonthMvpReveal(this.selectedMonth);
        }
      }
    }
    this.hydrateFromPredictions();
  }

  /** Pre-fill local form state from existing user predictions. */
  private hydrateFromPredictions(): void {
    for (const p of this.myPredictions) {
      const payload = parsePayload(p);
      if (!payload) continue;
      if (p.type === 'match_exact') {
        const mp = payload as MatchExactPayload;
        this.matchPredictions[mp.matchId] = { home: mp.homeGoals, away: mp.awayGoals };
      } else if (p.type === 'group_winner') {
        const gp = payload as GroupWinnerPayload;
        if (gp.groupKey === this.selectedGroup) {
          this.groupFirstTeamId = gp.firstTeamId;
          this.groupSecondTeamId = gp.secondTeamId;
        }
      } else if (p.type === 'group_third') {
        const gtp = payload as GroupThirdPayload;
        if (gtp.groupKey === this.selectedGroup) {
          this.groupThirdTeamId = gtp.teamId;
        }
      } else if (p.type === 'tournament_winner') {
        this.winnerTeamId = (payload as TournamentWinnerPayload).teamId;
      } else if (p.type === 'top_scorer') {
        this.topScorerPlayerId = (payload as TopScorerPayload).playerId;
      } else if (p.type === 'mvp' && this.type === 'mvp') {
        this.proPlayerId = (payload as MvpPayload).playerId;
      } else if (p.type === 'golden_glove' && this.type === 'golden_glove') {
        this.proPlayerId = (payload as GoldenGlovePayload).playerId;
      } else if (p.type === 'top_assister' && this.type === 'top_assister') {
        this.proPlayerId = (payload as TopAssisterPayload).playerId;
      } else if (p.type === 'match_mvp' && this.type === 'match_mvp') {
        const mmp = payload as MatchMvpPayload;
        // Match-specific MVP: only hydrate when matchId matches the URL one.
        if (!this.singleMatchId || mmp.matchId === this.singleMatchId) {
          this.proPlayerId = mmp.playerId;
        }
      } else if (p.type === 'best_young_player' && this.type === 'best_young_player') {
        // Pre-v0.1.16 a UI bug stored a teamId in this playerId field. Reject
        // that legacy value (teams are loaded by now) so the submit button
        // stays disabled and the user is forced to pick a real player.
        const youngId = (payload as BestYoungPlayerPayload).playerId;
        if (!this.teams.some((t) => t.id === youngId)) {
          this.proPlayerId = youngId;
        }
      } else if (p.type === 'final_matchup' && this.type === 'final_matchup') {
        const fm = payload as FinalMatchupPayload;
        this.finalMatchupAId = fm.teamAId;
        this.finalMatchupBId = fm.teamBId;
      } else if (p.type === 'top_scorer_team' && this.type === 'top_scorer_team') {
        this.topScorerTeamPickId = (payload as TopScorerTeamPayload).teamId;
      } else if (p.type === 'semifinalists' && this.type === 'semifinalists') {
        const sp = payload as SemifinalistsPayload;
        this.semiTeamIds = Array.isArray(sp.teamIds) ? sp.teamIds.slice(0, 4) : [];
      } else if (p.type === 'third_place' && this.type === 'third_place') {
        this.thirdPlaceTeamId = (payload as ThirdPlacePayload).teamId;
      } else if (p.type === 'silver_ball' && this.type === 'silver_ball') {
        this.silverBallPlayerId = (payload as SilverBallPayload).playerId;
      } else if (p.type === 'final_score' && this.type === 'final_score') {
        const fs = payload as FinalScorePayload;
        this.finalHomeGoals = fs.homeGoals;
        this.finalAwayGoals = fs.awayGoals;
      } else if (this.isLeagueSingleTeamType() && p.type === this.type) {
        this.leagueTeamId = (payload as LeagueWinnerPayload).teamId;
      } else if (this.isLeagueTeamSetType() && p.type === this.type) {
        const set = payload as LeagueTeamSetPayload;
        this.leagueTeamSetIds = Array.isArray(set.teamIds)
          ? set.teamIds.slice(0, this.leagueTeamSetMax())
          : [];
      } else if (p.type === 'league_table' && this.type === 'league_table') {
        const tbl = payload as LeagueTablePayload;
        this.leagueTableIds = Array.isArray(tbl.teamIds) ? [...tbl.teamIds] : [];
      } else if (p.type === 'coach_sacked' && this.type === 'coach_sacked') {
        this.coachTeamId = (payload as CoachSackedPayload).teamId;
      } else if (p.type === 'month_mvp' && this.type === 'month_mvp') {
        // Only hydrate the player for the currently-selected month (one pick per month).
        if (this.selectedMonth && p.targetId === this.selectedMonth) {
          this.monthMvpPlayerId = (payload as MonthMvpPayload).playerId;
        }
      }
    }
  }

  protected entryFor(matchId: string): { home: number | null; away: number | null } {
    return this.matchPredictions[matchId] ??= { home: null, away: null };
  }

  // ---- Power-ups (shield) ----------------------------------------------------

  /** True when the current league has the SabiCoins economy enabled. */
  protected coinsOn(): boolean {
    return coinsEnabled(this.league);
  }

  /** The user's own match_exact prediction id for a match, if it exists. */
  protected predictionIdForMatch(matchId: string): string | null {
    const own = this.myPredictions.find(
      (p) => p.type === 'match_exact' && p.targetId === matchId,
    );
    return own?.id ?? null;
  }

  /** Activate a shield on the user's own pick for {@code matchId}. */
  protected async shieldMatch(matchId: string, event?: Event): Promise<void> {
    const leagueId = this.leagueId;
    const anchor = event?.currentTarget as HTMLElement | undefined;
    const predictionId = this.predictionIdForMatch(matchId);
    if (!leagueId || !predictionId) {
      await this.toast.show('No tienes una predicción que proteger.', 'info');
      return;
    }
    const cost = POWER_UP_COST.shield;
    if (this.walletStore.syncBalance() < cost) {
      await this.alert.show({
        header: 'SabiCoins insuficientes',
        message: 'No tienes suficientes SabiCoins para esta acción.',
        buttons: [
          { text: 'Ahora no', role: 'cancel' },
          { text: 'Conseguir más', handler: () => { void this.router.navigate(['/home/tienda']); } },
        ],
      });
      return;
    }
    const ok = await this.alert.confirm('Proteger predicción',
      `Activa un escudo en tu predicción por ${cost} SabiCoins. Nadie podrá cambiarla.`, 'sabios-alert-coin');
    if (!ok) return;
    try {
      await this.loading.wrap(this.powerUpApi.activateShield(leagueId, predictionId), 'Aplicando...');
      coinFly(anchor);
      await this.toast.show('Escudo activado 🛡️', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Proteger predicción', message: defaultError(err), buttons: ['OK'] });
    }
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
      case 'match_exact':            return this.singleMatch ? 'Resultado del partido' : 'Resultados exactos';
      case 'group_winner':           return 'Ganadores de grupo';
      case 'group_third':            return 'Tercero del grupo';
      case 'tournament_winner':      return 'Ganador del Mundial';
      case 'top_scorer':             return 'Pichichi';
      case 'mvp':                    return 'Balón de Oro';
      case 'golden_glove':           return 'Mejor portero';
      case 'best_young_player':      return 'Mejor jugador joven';
      case 'top_assister':           return 'Máximo asistente';
      case 'match_cards':            return 'Tarjetas del partido';
      case 'match_mvp':              return 'MVP del partido';
      case 'final_matchup':          return 'Finalistas del Mundial';
      case 'top_scorer_team':        return 'Selección del Pichichi';
      case 'semifinalists':          return 'Semifinalistas';
      case 'third_place':            return 'Tercer lugar';
      case 'silver_ball':            return 'Balón de Plata';
      case 'final_score':            return 'Resultado de la final';
      case 'league_winner':          return 'Ganador de la liga';
      case 'league_runner_up':       return 'Segundo clasificado';
      case 'league_third':           return 'Tercer clasificado';
      case 'league_europa':          return 'Europa League';
      case 'league_conference':      return 'Conference League';
      case 'league_relegation':      return 'Descenso';
      case 'league_table':           return 'Clasificación completa';
      case 'coach_sacked':           return 'Primer destituido';
      case 'month_mvp':              return 'MVP del mes';
      default:                       return 'Predicción';
    }
  }

  protected subtitle(): string {
    switch (this.type) {
      case 'match_exact':            return this.singleMatch ? 'Predice el marcador exacto.' : 'Predice los marcadores partido a partido.';
      case 'group_winner':           return 'Acierta 1º y 2º de cada grupo.';
      case 'group_third':            return 'Acierta el tercero del grupo.';
      case 'tournament_winner':      return 'El campeón del Mundial 2026.';
      case 'top_scorer':             return 'El máximo goleador del torneo.';
      case 'mvp':                    return 'El mejor jugador del torneo.';
      case 'golden_glove':           return 'El mejor portero del torneo.';
      case 'best_young_player':      return 'El mejor jugador joven del torneo.';
      case 'top_assister':           return 'Quien más asistencias dé.';
      case 'match_cards':            return 'Predice el rango de tarjetas del partido.';
      case 'match_mvp':              return 'Mejor jugador del partido.';
      case 'final_matchup':          return 'Las dos selecciones que jugarán la final (sin orden).';
      case 'top_scorer_team':        return 'La selección a la que pertenecerá el Pichichi.';
      case 'semifinalists':          return 'Elige las 4 selecciones que llegarán a semifinales.';
      case 'third_place':            return 'El equipo que quedará en tercer lugar.';
      case 'silver_ball':            return 'El segundo mejor jugador del torneo.';
      case 'final_score':            return 'El marcador exacto de la gran final.';
      case 'league_winner':          return 'El campeón de la liga.';
      case 'league_runner_up':       return 'El subcampeón de la liga.';
      case 'league_third':           return 'El tercer clasificado.';
      case 'league_europa':          return 'Los equipos clasificados a Europa League.';
      case 'league_conference':      return 'El equipo clasificado a Conference League.';
      case 'league_relegation':      return 'Los 3 equipos que descienden.';
      case 'league_table':           return 'Ordena toda la tabla, del 1º al último.';
      case 'coach_sacked':           return 'El primer entrenador en ser destituido.';
      case 'month_mvp':              return 'El mejor jugador del mes.';
      default:                       return '';
    }
  }

  protected heroIcon(): string {
    switch (this.type) {
      case 'match_exact':            return '🎯';
      case 'group_winner':           return '🥇';
      case 'group_third':            return '🥉';
      case 'tournament_winner':      return '🏆';
      case 'top_scorer':             return '⚽';
      case 'mvp':                    return '⭐';
      case 'golden_glove':           return '🧤';
      case 'best_young_player':      return '🚀';
      case 'top_assister':           return '⚡';
      case 'match_cards':            return '🟨';
      case 'match_mvp':              return '🏅';
      case 'final_matchup':          return '🥊';
      case 'top_scorer_team':        return '🎯';
      case 'semifinalists':          return '🏟️';
      case 'third_place':            return '🥉';
      case 'silver_ball':            return '🥈';
      case 'final_score':            return '🏅';
      case 'league_winner':          return '🏆';
      case 'league_runner_up':       return '🥈';
      case 'league_third':           return '🥉';
      case 'league_europa':          return '🌟';
      case 'league_conference':      return '✨';
      case 'league_relegation':      return '⬇️';
      case 'league_table':           return '📊';
      case 'coach_sacked':           return '🧨';
      case 'month_mvp':              return '📅';
      default:                       return '🎯';
    }
  }

  protected isProType(): boolean {
    return isProOnly(this.type);
  }

  protected isPlatinumType(): boolean {
    return isPlatinumOnly(this.type);
  }

  /**
   * True when the current `type` is locked behind the league's tier:
   *   - PLATINUM-only types are locked unless league is platinum.
   *   - PRO/PLATINUM types are locked when league is free.
   */
  protected isTypeLockedForTier(): boolean {
    if (!this.league) return false;
    if (this.isPlatinumType()) return this.league.tier !== 'platinum';
    if (this.isProType())      return this.league.tier === 'free';
    return false;
  }

  protected isLockedView(m: MatchView): boolean {
    if (m.status !== 'scheduled') return true;
    if (!m.kickoffAt) return false;
    return serverTime(m.kickoffAt) <= Date.now();
  }

  protected kickoffLabel(m: MatchView): string {
    return m.kickoffAt ? formatKickoff(m.kickoffAt, { withZone: false }) : '';
  }

  /**
   * Localized deadline for the currently-selected group's bets = its first
   * group-stage fixture. Returns null if unknown or already started.
   */
  protected groupDeadlineLabel(): string | null {
    const ids = new Set(this.teams.filter((t) => t.groupKey === this.selectedGroup).map((t) => t.id));
    if (ids.size === 0) return null;
    let earliest = Infinity;
    for (const m of this.allMatches) {
      if (m.stage !== 'group' || !m.kickoffAt) continue;
      if (!ids.has(m.homeTeamId) && !ids.has(m.awayTeamId)) continue;
      earliest = Math.min(earliest, serverTime(m.kickoffAt));
    }
    if (!isFinite(earliest) || Date.now() >= earliest) return null;
    return formatKickoff(this.allMatches.find((m) => serverTime(m.kickoffAt) === earliest)!.kickoffAt, { long: true });
  }

  protected matchdayTitle(md: string): string {
    return matchdayLabel(md);
  }

  protected orderedMatchdays(): string[] {
    return Object.keys(this.matchesByMatchday).sort((a, b) => matchdayOrder(a) - matchdayOrder(b));
  }

  protected groupTeams(group: string): Team[] {
    return this.teams.filter((t) => t.groupKey === group);
  }

  /** Each group position must use a distinct team — the picker for a
   *  position hides any team already chosen in the other two. To put a
   *  team in a new position the user has to clear / change the previous
   *  one (no auto-swap, simpler model). */
  protected availableFirstTeams(group: string): Team[] {
    return this.groupTeams(group).filter((t) =>
      t.id !== this.groupSecondTeamId && t.id !== this.groupThirdTeamId);
  }

  protected availableSecondTeams(group: string): Team[] {
    return this.groupTeams(group).filter((t) =>
      t.id !== this.groupFirstTeamId && t.id !== this.groupThirdTeamId);
  }

  protected availableThirdTeams(group: string): Team[] {
    return this.groupTeams(group).filter((t) =>
      t.id !== this.groupFirstTeamId && t.id !== this.groupSecondTeamId);
  }

  /** Whenever the 1st-place pick changes, drop the 2nd if it now collides. */
  protected onFirstTeamChange(): void {
    if (this.groupFirstTeamId && this.groupSecondTeamId === this.groupFirstTeamId) {
      this.groupSecondTeamId = null;
    }
  }

  /** Toggle / set the 1st-place pick and reset the 2nd if it now collides. */
  protected pickGroupFirst(teamId: string): void {
    this.groupFirstTeamId = teamId;
    this.onFirstTeamChange();
  }

  protected filteredTeams(): Team[] {
    const q = this.teamQuery.trim().toLowerCase();
    if (!q) return this.teams;
    return this.teams.filter((t) =>
      t.code.toLowerCase().includes(q) || t.name.toLowerCase().includes(q),
    );
  }

  protected filteredPlayers(): Player[] {
    const q = this.playerQuery.trim().toLowerCase();
    // golden_glove ("Mejor portero") may only pick goalkeepers. Every other
    // player-picker type (top_scorer / mvp / top_assister / match_mvp /
    // best_young_player / silver_ball) keeps the full roster.
    const pool = this.type === 'golden_glove'
      ? this.players.filter((p) => p.position === 'Goalkeeper')
      : this.players;
    if (!q) return pool;
    return pool.filter((p) => p.name.toLowerCase().includes(q));
  }

  /** Filtered players grouped into the ordered position buckets (GK→DEF→MID→FWD). */
  protected filteredPlayerGroups(): PositionGroup[] {
    return groupByPosition(this.filteredPlayers());
  }

  /** Spanish section header for a position bucket (this page uses literal ES). */
  protected positionLabel(bucket: PositionGroup['bucket']): string {
    switch (bucket) {
      case 'GK':  return 'Portero';
      case 'DEF': return 'Defensa';
      case 'MID': return 'Mediocentro';
      case 'FWD': return 'Delantero';
    }
  }

  protected teamCodeFor(teamId: string | undefined): string {
    if (!teamId) return '';
    return this.teams.find((t) => t.id === teamId)?.code ?? '';
  }

  protected teamCrestFor(teamId: string | undefined): string | undefined {
    if (!teamId) return undefined;
    return this.teams.find((t) => t.id === teamId)?.crestUrl;
  }

  protected isSingleMatchReady(): boolean {
    if (!this.singleMatch) return false;
    const e = this.matchPredictions[this.singleMatch.id];
    return !!e && e.home !== null && e.away !== null;
  }

  // ---------------------------------------------------------------------------

  protected async submitSingleMatch(m: MatchView): Promise<void> {
    if (!this.leagueId) return;
    const entry = this.matchPredictions[m.id];
    if (!entry || entry.home === null || entry.away === null) {
      await this.toast.show('Introduce el marcador', 'info');
      return;
    }
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'match_exact',
        targetId: m.id,
        payloadJson: serializePayload(
          { matchId: m.id, homeGoals: entry.home, awayGoals: entry.away },
          'match_exact',
        ),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Predicción guardada', 'success');
      await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitMatchExact(): Promise<void> {
    if (!this.leagueId) return;
    const entries = Object.entries(this.matchPredictions)
      .filter(([, v]) => v.home !== null && v.away !== null);
    if (entries.length === 0) {
      await this.toast.show('Nada que guardar', 'info');
      return;
    }
    try {
      for (const [matchId, score] of entries) {
        const command: PlacePrediction = {
          id: uuid(),
          leagueId: this.leagueId,
          type: 'match_exact',
          targetId: matchId,
          payloadJson: serializePayload(
            { matchId, homeGoals: score.home as number, awayGoals: score.away as number },
            'match_exact',
          ),
          isJoker: false,
        };
        await this.predictionApi.place(command);
      }
      await this.toast.show('Predicciones guardadas', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitGroupWinner(): Promise<void> {
    if (!this.leagueId || !this.groupFirstTeamId || !this.groupSecondTeamId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'group_winner',
        targetId: this.selectedGroup,
        payloadJson: serializePayload({
          groupKey: this.selectedGroup,
          firstTeamId: this.groupFirstTeamId,
          secondTeamId: this.groupSecondTeamId,
        }, 'group_winner'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show(`Grupo ${this.selectedGroup} guardado`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitGroupThird(): Promise<void> {
    if (!this.leagueId || !this.groupThirdTeamId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'group_third',
        targetId: this.selectedGroup,
        payloadJson: serializePayload(
          { groupKey: this.selectedGroup, teamId: this.groupThirdTeamId },
          'group_third',
        ),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show(`3º del Grupo ${this.selectedGroup} guardado`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitTournamentWinner(): Promise<void> {
    if (!this.leagueId || !this.winnerTeamId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'tournament_winner',
        targetId: null,
        payloadJson: serializePayload({ teamId: this.winnerTeamId }, 'tournament_winner'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Ganador guardado', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitTopScorer(): Promise<void> {
    if (!this.leagueId || !this.topScorerPlayerId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'top_scorer',
        targetId: null,
        payloadJson: serializePayload({ playerId: this.topScorerPlayerId }, 'top_scorer'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Pichichi guardado', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async goUpgrade(): Promise<void> {
    if (!this.leagueId) return;
    await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
  }

  /** True if `type` uses the shared PRO player-picker UI. */
  protected isPlayerPickerType(): boolean {
    return this.type === 'mvp' || this.type === 'golden_glove'
        || this.type === 'top_assister' || this.type === 'match_mvp'
        || this.type === 'best_young_player';
  }

  protected proSubmitLabel(): string {
    switch (this.type) {
      case 'mvp':                return 'Guardar Balón de Oro';
      case 'golden_glove':       return 'Guardar portero';
      case 'top_assister':       return 'Guardar asistente';
      case 'match_mvp':          return 'Guardar MVP del partido';
      case 'best_young_player':  return 'Guardar mejor jugador joven';
      default:                   return 'Guardar';
    }
  }

  protected async submitProPlayer(): Promise<void> {
    if (!this.leagueId || !this.proPlayerId) return;
    try {
      let payloadJson: string;
      let targetId: string | null = null;
      if (this.type === 'match_mvp') {
        if (!this.singleMatchId) {
          await this.toast.show('Selecciona un partido para el MVP', 'info');
          return;
        }
        payloadJson = serializePayload(
          { matchId: this.singleMatchId, playerId: this.proPlayerId },
          'match_mvp',
        );
        targetId = this.singleMatchId;
      } else if (this.type === 'mvp') {
        payloadJson = serializePayload({ playerId: this.proPlayerId }, 'mvp');
      } else if (this.type === 'golden_glove') {
        payloadJson = serializePayload({ playerId: this.proPlayerId }, 'golden_glove');
      } else if (this.type === 'top_assister') {
        payloadJson = serializePayload({ playerId: this.proPlayerId }, 'top_assister');
      } else if (this.type === 'best_young_player') {
        payloadJson = serializePayload({ playerId: this.proPlayerId } as BestYoungPlayerPayload, 'best_young_player');
      } else {
        return;
      }
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: this.type,
        targetId,
        payloadJson,
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Predicción guardada', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- final_matchup helpers + submit -----------------------------------------

  protected finalMatchupTeamA(): Team | null {
    return this.teams.find((t) => t.id === this.finalMatchupAId) ?? null;
  }

  protected finalMatchupTeamB(): Team | null {
    return this.teams.find((t) => t.id === this.finalMatchupBId) ?? null;
  }

  protected isFinalMatchupPicked(teamId: string): boolean {
    return this.finalMatchupAId === teamId || this.finalMatchupBId === teamId;
  }

  protected toggleFinalMatchup(teamId: string): void {
    if (this.finalMatchupAId === teamId) {
      this.finalMatchupAId = null;
    } else if (this.finalMatchupBId === teamId) {
      this.finalMatchupBId = null;
    } else if (!this.finalMatchupAId) {
      this.finalMatchupAId = teamId;
    } else if (!this.finalMatchupBId) {
      this.finalMatchupBId = teamId;
    } else {
      // Both slots full — replace slot B with the new pick.
      this.finalMatchupBId = teamId;
    }
  }

  protected finalMatchupReady(): boolean {
    return !!this.finalMatchupAId && !!this.finalMatchupBId
        && this.finalMatchupAId !== this.finalMatchupBId;
  }

  protected async submitFinalMatchup(): Promise<void> {
    if (!this.leagueId || !this.finalMatchupReady()) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'final_matchup',
        targetId: null,
        payloadJson: serializePayload(
          { teamAId: this.finalMatchupAId!, teamBId: this.finalMatchupBId! },
          'final_matchup',
        ),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Finalistas guardados', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- top_scorer_team submit -------------------------------------------------

  protected async submitTopScorerTeam(): Promise<void> {
    if (!this.leagueId || !this.topScorerTeamPickId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'top_scorer_team',
        targetId: null,
        payloadJson: serializePayload({ teamId: this.topScorerTeamPickId }, 'top_scorer_team'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Selección del Pichichi guardada', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- semifinalists helpers + submit -----------------------------------------

  protected isSemifinalistPicked(teamId: string): boolean {
    return this.semiTeamIds.includes(teamId);
  }

  protected toggleSemifinalist(teamId: string): void {
    const idx = this.semiTeamIds.indexOf(teamId);
    if (idx >= 0) {
      this.semiTeamIds = this.semiTeamIds.filter((id) => id !== teamId);
      return;
    }
    if (this.semiTeamIds.length >= 4) return;
    this.semiTeamIds = [...this.semiTeamIds, teamId];
  }

  protected async submitSemifinalists(): Promise<void> {
    if (!this.leagueId || this.semiTeamIds.length !== 4) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'semifinalists',
        targetId: null,
        payloadJson: serializePayload({ teamIds: this.semiTeamIds }, 'semifinalists'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Semifinalistas guardados', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- third_place submit (PLATINUM) ------------------------------------------

  protected async submitThirdPlace(): Promise<void> {
    if (!this.leagueId || !this.thirdPlaceTeamId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'third_place',
        targetId: null,
        payloadJson: serializePayload({ teamId: this.thirdPlaceTeamId } as ThirdPlacePayload, 'third_place'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Tercer lugar guardado', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- silver_ball submit (PLATINUM) -----------------------------------------

  protected async submitSilverBall(): Promise<void> {
    if (!this.leagueId || !this.silverBallPlayerId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'silver_ball',
        targetId: null,
        payloadJson: serializePayload({ playerId: this.silverBallPlayerId } as SilverBallPayload, 'silver_ball'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Balon de Plata guardado', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- final_score helpers + submit ------------------------------------------

  protected isFinalScoreReady(): boolean {
    return this.finalHomeGoals !== null && this.finalAwayGoals !== null
        && this.finalHomeGoals >= 0 && this.finalAwayGoals >= 0;
  }

  protected async submitFinalScore(): Promise<void> {
    if (!this.leagueId || !this.isFinalScoreReady()) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'final_score',
        targetId: null,
        payloadJson: serializePayload(
          { homeGoals: this.finalHomeGoals as number, awayGoals: this.finalAwayGoals as number },
          'final_score',
        ),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Marcador de la final guardado', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  private parseType(t: string): PredictionType {
    const allowed: PredictionType[] = [
      'match_exact','group_winner','group_third','tournament_winner','top_scorer',
      'mvp','golden_glove','best_young_player','top_assister','match_cards','match_mvp',
      'final_matchup','top_scorer_team','semifinalists','third_place',
      'silver_ball','final_score',
      // Club competition (PD/CL) season globals + props.
      'league_winner','league_runner_up','league_third',
      'league_europa','league_conference','league_relegation','league_table',
      'coach_sacked','month_mvp',
    ];
    return (allowed as string[]).includes(t) ? (t as PredictionType) : 'match_exact';
  }

  // ===========================================================================
  // Club competition (PD/CL) season globals + props
  // ===========================================================================

  /** True when `type` is a single-team league global (campeón / 2º / 3º). */
  protected isLeagueSingleTeamType(): boolean {
    return this.type === 'league_winner'
        || this.type === 'league_runner_up'
        || this.type === 'league_third';
  }

  /** True when `type` is a multi-team league global (Europa / Conference / descenso). */
  protected isLeagueTeamSetType(): boolean {
    return this.type === 'league_europa'
        || this.type === 'league_conference'
        || this.type === 'league_relegation';
  }

  /** Max teams selectable for the current team-set league global. */
  protected leagueTeamSetMax(): number {
    if (this.type === 'league_relegation') return 3;
    if (this.type === 'league_europa') return 2;
    return 1; // league_conference
  }

  protected leagueTeamSetCount(): number {
    return this.leagueTeamSetIds.length;
  }

  protected isLeagueTeamSetPicked(teamId: string): boolean {
    return this.leagueTeamSetIds.includes(teamId);
  }

  protected toggleLeagueTeamSet(teamId: string): void {
    const idx = this.leagueTeamSetIds.indexOf(teamId);
    if (idx >= 0) {
      this.leagueTeamSetIds = this.leagueTeamSetIds.filter((id) => id !== teamId);
      return;
    }
    if (this.leagueTeamSetIds.length >= this.leagueTeamSetMax()) return;
    this.leagueTeamSetIds = [...this.leagueTeamSetIds, teamId];
  }

  protected leagueTeamSetReady(): boolean {
    // Allow up to the cap; require at least one. Conference requires exactly 1.
    if (this.type === 'league_conference') return this.leagueTeamSetIds.length === 1;
    return this.leagueTeamSetIds.length >= 1
        && this.leagueTeamSetIds.length <= this.leagueTeamSetMax();
  }

  protected leagueTeamSetHint(): string {
    if (this.type === 'league_relegation') return 'Elige los 3 equipos que descienden';
    if (this.type === 'league_europa')     return 'Elige hasta 2 equipos';
    return 'Elige 1 equipo';
  }

  protected async submitLeagueSingleTeam(): Promise<void> {
    if (!this.leagueId || !this.leagueTeamId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: this.type,
        targetId: null,
        payloadJson: serializePayload({ teamId: this.leagueTeamId } as LeagueWinnerPayload, this.type),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Predicción guardada', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitLeagueTeamSet(): Promise<void> {
    if (!this.leagueId || !this.leagueTeamSetReady()) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: this.type,
        targetId: null,
        payloadJson: serializePayload({ teamIds: this.leagueTeamSetIds } as LeagueTeamSetPayload, this.type),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Predicción guardada', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- league_table (PLATINUM) — full ordered final standings -----------------

  /** 1-based position of a team in the ordered table (0 if not yet placed). */
  protected leagueTablePosition(teamId: string): number {
    return this.leagueTableIds.indexOf(teamId) + 1;
  }

  protected isLeagueTablePicked(teamId: string): boolean {
    return this.leagueTableIds.includes(teamId);
  }

  /** Teams still waiting to be placed, in the searchbar's filtered order. */
  protected leagueTableRemaining(): Team[] {
    return this.filteredTeams().filter((t) => !this.isLeagueTablePicked(t.id));
  }

  /** The ordered standings as resolved Team objects (for the numbered list). */
  protected leagueTableOrdered(): Team[] {
    return this.leagueTableIds
      .map((id) => this.teams.find((t) => t.id === id))
      .filter((t): t is Team => !!t);
  }

  /** Append a team to the end of the standings (next free position). */
  protected pickLeagueTable(teamId: string): void {
    if (this.isLeagueTablePicked(teamId)) return;
    this.leagueTableIds = [...this.leagueTableIds, teamId];
  }

  /** Remove a team from the standings; everyone below shifts up one place. */
  protected removeLeagueTable(teamId: string): void {
    this.leagueTableIds = this.leagueTableIds.filter((id) => id !== teamId);
  }

  /** Undo the last placement. */
  protected undoLeagueTable(): void {
    this.leagueTableIds = this.leagueTableIds.slice(0, -1);
  }

  protected resetLeagueTable(): void {
    this.leagueTableIds = [];
  }

  /** Ready to submit once every team is placed (a full, complete table). */
  protected leagueTableReady(): boolean {
    return this.teams.length > 0 && this.leagueTableIds.length === this.teams.length;
  }

  protected async submitLeagueTable(): Promise<void> {
    if (!this.leagueId || !this.leagueTableReady()) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'league_table',
        targetId: null,
        payloadJson: serializePayload({ teamIds: this.leagueTableIds } as LeagueTablePayload, 'league_table'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Clasificación guardada', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- coach_sacked (PLATINUM) — single team picker ---------------------------

  protected async submitCoachSacked(): Promise<void> {
    if (!this.leagueId || !this.coachTeamId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'coach_sacked',
        targetId: null,
        payloadJson: serializePayload({ teamId: this.coachTeamId } as CoachSackedPayload, 'coach_sacked'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Predicción guardada', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- month_mvp (PLATINUM) — month selector + player picker ------------------

  /**
   * Season months for the league's competition, derived from the loaded
   * fixtures' kickoff dates. Each entry is `{ key: "YYYY-MM", label }`. Used as
   * the `targetId` of a `month_mvp` prediction (one pick per month).
   */
  protected seasonMonths(): Array<{ key: string; label: string }> {
    const seen = new Map<string, true>();
    for (const m of this.allMatches) {
      if (!m.kickoffAt) continue;
      // kickoffAt is UTC-naive — take the YYYY-MM prefix directly (no TZ math).
      const key = m.kickoffAt.slice(0, 7);
      if (key.length === 7) seen.set(key, true);
    }
    const keys = Array.from(seen.keys()).sort();
    return keys.map((key) => ({ key, label: this.monthLabel(key) }));
  }

  private monthLabel(key: string): string {
    const [y, mo] = key.split('-');
    const names = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
                   'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const idx = parseInt(mo, 10);
    const name = names[idx] ?? key;
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
  }

  /** Re-hydrate the month_mvp player when the user switches months. */
  protected onMonthChange(month: string): void {
    this.selectedMonth = month;
    this.monthMvpPlayerId = null;
    const existing = this.myPredictions.find(
      (p) => p.type === 'month_mvp' && p.targetId === month,
    );
    if (existing) {
      const payload = parsePayload(existing) as MonthMvpPayload | null;
      if (payload) this.monthMvpPlayerId = payload.playerId;
    }
    // Locked month → switch to the reveal view: load every member's pick.
    this.monthMvpReveal = [];
    if (this.isMonthLockedYet(month)) {
      void this.loadMonthMvpReveal(month);
    }
  }

  /** Name of the player currently chosen for the selected month (null if none).
   *  Surfaced as a "Tu elección: X" banner so the pick is visible without
   *  scrolling the long roster when re-entering an already-answered month. */
  protected monthMvpPlayerName(): string | null {
    if (!this.monthMvpPlayerId) return null;
    // Resolve from the FULL roster (not the competition-scoped list) so the
    // chosen player's name always renders, independent of load order.
    return this.rawPlayers.find((p) => p.id === this.monthMvpPlayerId)?.name ?? null;
  }

  /** True when the user already has a month_mvp pick for this month → the month
   *  chip shows a check so answered months are obvious at a glance. */
  protected hasMonthPick(monthKey: string): boolean {
    return this.myPredictions.some((p) => p.type === 'month_mvp' && p.targetId === monthKey);
  }

  protected async submitMonthMvp(): Promise<void> {
    if (!this.leagueId || !this.selectedMonth || !this.monthMvpPlayerId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.leagueId,
        type: 'month_mvp',
        targetId: this.selectedMonth,
        payloadJson: serializePayload({ playerId: this.monthMvpPlayerId } as MonthMvpPayload, 'month_mvp'),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Predicción guardada', 'success');
      if (this.leagueId) await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  // --- month_mvp per-month lock + reveal --------------------------------------

  /**
   * ISO kickoff of the FIRST (earliest) match of `monthKey` ("YYYY-MM") in this
   * league's competition, or null when the month has no fixtures. This is the
   * instant the month locks/reveals — the same "first match of the month" the
   * backend `MonthStartGate` uses. `allMatches` is already competition-scoped
   * (rescopeData), but we re-check `competitionCode` defensively.
   */
  protected monthFirstKickoff(monthKey: string): string | null {
    const code = this.league?.competitionCode;
    let earliest: string | null = null;
    for (const m of this.allMatches) {
      if (!m.kickoffAt) continue;
      if (code && m.competitionCode && m.competitionCode !== code) continue;
      // kickoffAt is UTC-naive — the YYYY-MM prefix is the calendar month.
      if (m.kickoffAt.slice(0, 7) !== monthKey) continue;
      if (earliest === null || m.kickoffAt < earliest) earliest = m.kickoffAt;
    }
    return earliest;
  }

  /**
   * Client-side mirror of the backend per-month lock: true once the month's
   * first match has kicked off. Source of truth is the backend; this only
   * dims/locks the UI. Uses `parseServerDate` so wall-clock-now matches the
   * server's instant.
   */
  protected isMonthLockedYet(monthKey: string): boolean {
    const first = this.monthFirstKickoff(monthKey);
    if (!first) return false;
    return monthLockedByKickoff(parseServerDate(first).getTime());
  }

  /** Localized "first match of the month" deadline datetime for an OPEN month. */
  protected monthDeadlineLabel(monthKey: string): string {
    const first = this.monthFirstKickoff(monthKey);
    return first ? formatKickoff(first, { long: true }) : '';
  }

  /**
   * Full deadline NOTE for the OPEN month picker, mirroring the per-match
   * `predictions.editDeadline` label — "Puedes predecir hasta el primer partido
   * del mes: {when}". Empty when the month has no fixtures.
   */
  protected monthDeadlineNote(monthKey: string): string {
    const when = this.monthDeadlineLabel(monthKey);
    if (!when) return '';
    return this.transloco.translate('predictions.editDeadlineMonth', { when });
  }

  /** All members' picks for the selected month, populated only once revealed. */
  public monthMvpReveal: MonthMvpPick[] = [];

  /**
   * Fetches the per-month reveal for the selected month. Populates
   * `monthMvpReveal` with every member's pick when the month is locked/revealed;
   * leaves it empty otherwise (the backend only returns the caller's own pick).
   */
  protected async loadMonthMvpReveal(monthKey: string): Promise<void> {
    this.monthMvpReveal = [];
    if (!this.leagueId) return;
    try {
      const res = await this.predictionApi.fetchMonthMvp(this.leagueId, monthKey);
      this.monthMvpReveal = res.revealed ? res.predictions : [];
    } catch {
      this.monthMvpReveal = [];
    }
    // OnPush: the reveal arrives after an await, so nudge change detection or
    // the freshly-loaded picks never paint.
    this.cdr.markForCheck();
  }

  /** Template i18n helper — translates a key with optional interpolation params. */
  protected t(key: string, params?: Record<string, unknown>): string {
    return this.transloco.translate(key, params);
  }

  /** Player display name for a revealed month_mvp pick (decodes `{ playerId }`). */
  protected monthPickPlayerName(pick: MonthMvpPick): string {
    try {
      const playerId = (JSON.parse(pick.payloadJson) as MonthMvpPayload).playerId;
      return this.rawPlayers.find((p) => p.id === playerId)?.name ?? 'Jugador';
    } catch {
      return 'Jugador';
    }
  }
}

