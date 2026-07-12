import { ChangeDetectionStrategy, Component, Input, OnInit, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { LockedTagComponent } from '@app/ui/shared/components/locked-tag.component';
import { ProBadgeComponent } from '@app/ui/shared/components/pro-badge.component';
import { AnimateInDirective } from '@app/ui/shared/directives/animate-in.directive';
import { FlagPipe } from '@app/ui/shared/components/flag.pipe';
import { TeamNamePipe } from '@app/ui/shared/components/team-name.pipe';
import { TranslocoService } from '@ngneat/transloco';
import { Router } from '@domain/ionic/router';
import { Toast } from '@domain/ionic/toast.ionic';
import { BaseComponent } from '@app/ui/shared/base/base.component';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { PredictionApi } from '@domain/service/api/prediction.api';
import {
  PredictionShareService,
  ShareFallbackError,
  GlobalSummaryRow,
} from '@domain/service/share/prediction-share.service';
import { Match, isLocked as isMatchLocked } from '@domain/model/match.model';
import { Team } from '@domain/model/team.model';
import { Player } from '@domain/model/player.model';
import { League, competitionOf, isFree as isLeagueFree, isPlatinum, isWorldCup } from '@domain/model/league.model';
import { matchdayLocked } from '@domain/function/lock.helper';
import {
  Prediction, parsePayload,
  MatchExactPayload, GroupWinnerPayload, GroupThirdPayload,
  TournamentWinnerPayload, TopScorerPayload, MvpPayload, GoldenGlovePayload,
  BestYoungPlayerPayload, TopAssisterPayload,
  FinalMatchupPayload, TopScorerTeamPayload, SemifinalistsPayload,
  ThirdPlacePayload, SilverBallPayload, MatchCardsPayload,
  FinalScorePayload,
  LeagueWinnerPayload, LeagueTeamSetPayload,
  CoachSackedPayload, MonthMvpPayload,
} from '@domain/model/prediction.model';
import { defer } from '@domain/function/promise.helper';
import { serverTime, formatKickoff } from '@domain/function/date.helper';
import { Alert } from '@domain/ionic/alert.ionic';

type PredictionType =
  | 'match_exact'
  | 'group_winner'
  | 'group_third'
  | 'tournament_winner'
  | 'top_scorer'
  | 'mvp'
  | 'golden_glove'
  | 'best_young_player'
  | 'top_assister'
  | 'match_cards'
  | 'match_mvp'
  | 'final_matchup'
  | 'top_scorer_team'
  | 'semifinalists'
  | 'third_place'
  | 'silver_ball'
  | 'final_score'
  | 'league_winner'
  | 'league_runner_up'
  | 'league_third'
  | 'league_europa'
  | 'league_conference'
  | 'league_relegation'
  | 'league_table'
  | 'coach_sacked'
  | 'month_mvp';

interface PredictionSlot {
  type: PredictionType;
  label: string;
  description: string;
  icon: string;
  emoji: string;
  proOnly?: boolean;
  /** Stricter gate: only PLATINUM leagues unlock this slot. */
  platinumOnly?: boolean;
  /** Slot is shown but not yet wired to a predict-page picker ("próximamente"). */
  comingSoon?: boolean;
  locked?: boolean;
  filled?: boolean;
  summary?: string;
  targetId?: string;
  /** User's current pick for this slot (if any) — drives the secondary line. */
  pick?: SlotPick;
}

const GLOBAL_SLOT_TEMPLATES: ReadonlyArray<Readonly<PredictionSlot>> = [
  { type: 'tournament_winner',      label: 'Ganador del Mundial',    description: 'Equipo campeón',                  icon: 'trophy',      emoji: '🏆' },
  { type: 'top_scorer',             label: 'Pichichi',               description: 'Máximo goleador',                 icon: 'football',    emoji: '⚽' },
  { type: 'final_matchup',          label: 'Finalistas',             description: 'Las dos selecciones de la final', icon: 'medal',       emoji: '🥊' },
  { type: 'top_scorer_team',        label: 'Selección del Pichichi', description: 'País del máximo goleador',        icon: 'flag',        emoji: '🎯' },
  { type: 'mvp',                    label: 'Balón de Oro',           description: 'MVP del torneo',                  icon: 'star',        emoji: '🥇', proOnly: true },
  { type: 'golden_glove',           label: 'Mejor portero',          description: 'Yashin / Zamora',                 icon: 'hand-right',  emoji: '🧤', proOnly: true },
  { type: 'best_young_player',      label: 'Mejor jugador joven',    description: 'Mejor joven del torneo',          icon: 'rocket',      emoji: '🚀', proOnly: true },
  { type: 'top_assister',           label: 'Máximo asistente',       description: 'Líder en asistencias',            icon: 'flash',       emoji: '⚡', proOnly: true },
  { type: 'semifinalists',          label: 'Semifinalistas',         description: 'Las 4 selecciones de semis',      icon: 'people',      emoji: '🏟️', proOnly: true },
  { type: 'third_place',            label: 'Tercer lugar',           description: 'Equipo que queda 3.º',            icon: 'medal',       emoji: '🥉', proOnly: true, platinumOnly: true },
  { type: 'silver_ball',            label: 'Balón de Plata',         description: '2.º mejor jugador',               icon: 'star-half',   emoji: '🥈', proOnly: true, platinumOnly: true },
  { type: 'final_score',            label: 'Resultado de la final',  description: 'Marcador exacto de la final',     icon: 'ribbon',      emoji: '🏅', proOnly: true, platinumOnly: true },
];

/**
 * Club competition (LaLiga / Champions) season-long globals. Mirrors the WC set
 * but with the final-table picks. Single-team slots (campeón / segundo / tercero)
 * route like `tournament_winner`; multi-team slots (Europa / Conference / descenso)
 * route like `semifinalists`. The full-table slot is PLATINUM and routes to an
 * ordered standings picker on the predict page.
 *
 * Ordered by tier so the list reads FREE first → PRO → PLATINUM last.
 */
const LEAGUE_GLOBAL_SLOT_TEMPLATES: ReadonlyArray<Readonly<PredictionSlot>> = [
  // --- FREE ---
  { type: 'league_winner',     label: 'Ganador',                  description: 'El campeón de la liga',            icon: 'trophy',     emoji: '🏆' },
  { type: 'league_runner_up',  label: 'Segundo',                  description: 'El subcampeón',                    icon: 'medal',      emoji: '🥈' },
  { type: 'top_scorer',        label: 'Pichichi',                 description: 'Máximo goleador',                  icon: 'football',   emoji: '⚽' },
  // --- PRO ---
  { type: 'golden_glove',      label: 'Zamora',                   description: 'Portero menos goleado',            icon: 'hand-right', emoji: '🧤', proOnly: true },
  { type: 'league_third',      label: 'Tercero',                  description: 'El tercer clasificado',            icon: 'medal',      emoji: '🥉', proOnly: true },
  { type: 'league_europa',     label: 'Europa League',            description: 'Clasificados a Europa League',     icon: 'shield',     emoji: '🌟', proOnly: true },
  { type: 'league_relegation', label: 'Descenso',                 description: 'Los 3 equipos que bajan',          icon: 'trending-down', emoji: '⬇️', proOnly: true },
  { type: 'top_assister',      label: 'Máximo asistente',         description: 'El líder en asistencias',          icon: 'flash',      emoji: '⚡', proOnly: true },
  // --- PLATINUM ---
  { type: 'league_conference', label: 'Conference',               description: 'Clasificado a Conference League',  icon: 'shield-half', emoji: '✨', proOnly: true, platinumOnly: true },
  { type: 'coach_sacked',      label: 'Primer destituido',        description: 'El primer entrenador cesado',      icon: 'flame',      emoji: '🧨', proOnly: true, platinumOnly: true },
  { type: 'month_mvp',         label: 'MVP del mes',              description: 'El mejor jugador de cada mes',     icon: 'calendar',   emoji: '📅', proOnly: true, platinumOnly: true },
  { type: 'league_table',      label: 'Clasificación completa',   description: 'Ordena toda la tabla, del 1º al último', icon: 'list',  emoji: '📊', proOnly: true, platinumOnly: true },
];

/**
 * Champions League (CL) season globals. A knockout-shaped competition has no
 * Europa/Conference qualification, no relegation, no league-third and no
 * month/coach props; it DOES crown a final (exact score) and a UEFA Player of
 * the Season (the {@code mvp} type). So the set diverges from LaLiga's:
 *
 * <ul>
 *   <li>"Finalista" reuses {@code league_runner_up} (the team that loses the final).</li>
 *   <li>"Semifinalistas" reuses {@code semifinalists} (the multi-team set).</li>
 *   <li>"Mejor jugador de la temporada" reuses {@code mvp} (UEFA CL Player of the Season).</li>
 *   <li>"Resultado exacto de la final" reuses {@code final_score}.</li>
 * </ul>
 *
 * Ordered FREE → PRO → PLATINUM like the other sets.
 */
const CHAMPIONS_GLOBAL_SLOT_TEMPLATES: ReadonlyArray<Readonly<PredictionSlot>> = [
  // --- FREE ---
  { type: 'league_winner',     label: 'Ganador',                       description: 'El campeón de la Champions',        icon: 'trophy',     emoji: '🏆' },
  { type: 'league_runner_up',  label: 'Finalista',                     description: 'El subcampeón (pierde la final)',   icon: 'medal',      emoji: '🥈' },
  { type: 'top_scorer',        label: 'Máximo goleador',               description: 'El pichichi de la competición',     icon: 'football',   emoji: '⚽' },
  // --- PRO ---
  { type: 'golden_glove',      label: 'Mejor portero',                 description: 'El portero de la temporada',        icon: 'hand-right', emoji: '🧤', proOnly: true },
  { type: 'semifinalists',     label: 'Semifinalistas',                description: 'Los 4 equipos de semifinales',      icon: 'business',   emoji: '🏟️', proOnly: true },
  { type: 'mvp',               label: 'Mejor jugador de la temporada', description: 'El UEFA Player of the Season',      icon: 'star',       emoji: '🥇', proOnly: true },
  { type: 'top_assister',      label: 'Máximo asistente',              description: 'El líder en asistencias',           icon: 'flash',      emoji: '⚡', proOnly: true },
  // --- PLATINUM ---
  { type: 'league_table',      label: 'Clasificación completa',        description: 'Ordena toda la liguilla, del 1º al último', icon: 'list', emoji: '📊', proOnly: true, platinumOnly: true },
  { type: 'final_score',       label: 'Resultado exacto de la final',  description: 'El marcador exacto de la final',    icon: 'ribbon',     emoji: '🏅', proOnly: true, platinumOnly: true },
];

/** Optional summary parts attached to a slot when the user has placed a pick. */
interface SlotPick {
  teamCode?: string;   // rendered via FlagPipe in the template
  crestUrl?: string;   // club crest URL — shown instead of the flag (LaLiga/Champions)
  text?: string;       // free-form text — e.g. "España", "Bellingham — ENG"
}

const GROUP_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

/** Custom sort: group matchdays first (MD1..MDn numerically), then knockouts. */
function matchdayOrder(md: string): number {
  if (!md) return 9999;
  const up = md.toUpperCase();
  const m = up.match(/^MD(\d+)$/);
  if (m) return parseInt(m[1], 10);
  if (up.startsWith('R32')) return 95;
  if (up.startsWith('R16')) return 100;
  if (up.startsWith('QF'))  return 200 + parseInt(up.replace(/\D/g, '') || '0', 10);
  if (up.startsWith('SF'))  return 300 + parseInt(up.replace(/\D/g, '') || '0', 10);
  if (up === 'FINAL' || up === 'F') return 400;
  if (up.startsWith('3RD') || up === 'THIRD') return 350;
  return 500;
}

function matchdayLabel(md: string): string {
  if (!md) return 'Sin jornada';
  const up = md.toUpperCase();
  const m = up.match(/^MD(\d+)$/);
  if (m) return `Jornada ${m[1]}`;
  if (up === 'R32') return 'Dieciseisavos';
  if (up.startsWith('R32')) return `Dieciseisavos ${up.replace('R32', '').trim() || ''}`.trim();
  if (up === 'R16') return 'Octavos';
  if (up.startsWith('R16')) return `Octavos ${up.replace('R16', '').trim() || ''}`.trim();
  if (up.startsWith('QF')) return `Cuartos ${up.replace('QF', '').trim() || ''}`.trim();
  if (up.startsWith('SF')) return `Semifinal ${up.replace('SF', '').trim() || ''}`.trim();
  if (up === 'FINAL') return 'Final';
  if (up.startsWith('3RD')) return '3er puesto';
  return md;
}

/**
 * Detail-page segment that lists all the global prediction slots, per-group
 * winners and the per-match accordion. PRO-only slots are dimmed and route
 * to the upgrade page when the user is on a free league.
 */
@Component({
  selector: 'app-predictions-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, LockedTagComponent, ProBadgeComponent, FlagPipe, AnimateInDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Global / season predictions -->
    <div class="flex items-center gap-3 mt-3 mb-2 px-2">
      <h2 class="font-display text-base font-extrabold text-sabios-primary tracking-tight">
        {{ isWorldCup(league) ? 'Apuestas globales' : 'Predicciones de temporada' }}
      </h2>
      <div class="flex-1 h-[2px] bg-sabios-gold/60 rounded-full"></div>
      @if (hasGlobalPicks()) {
        <button
          type="button"
          (click)="shareGlobals()"
          aria-label="Compartir mis predicciones globales"
          class="shrink-0 inline-flex items-center gap-1.5 pl-2.5 pr-3 py-1.5 rounded-full
                 bg-sabios-gold text-sabios-primary text-xs font-extrabold tracking-wide
                 shadow-sabios-glow hover:brightness-105 active:scale-95 transition-all">
          <ion-icon name="share-social-outline" class="text-sm"></ion-icon>
          Compartir
        </button>
      }
    </div>
    <div appAnimateIn class="mx-2 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
      @for (slot of globalSlots; track slot.type) {
        <button
          type="button"
          (click)="openSlot(slot)"
          [class.opacity-60]="isSlotLocked(slot) || slot.comingSoon"
          [class.cursor-not-allowed]="isSlotLocked(slot) || slot.comingSoon"
          class="w-full flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0
                 hover:bg-sabios-bg transition-colors text-left">
          <div class="w-11 h-11 rounded-xl bg-sabios-bg flex items-center justify-center text-2xl">
            {{ slot.emoji }}
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <h3 class="font-bold text-sabios-primary truncate">{{ slot.label }}</h3>
              @if (slot.platinumOnly) {
                <app-pro-badge tier="platinum"></app-pro-badge>
              } @else if (slot.proOnly) {
                <app-pro-badge></app-pro-badge>
              }
            </div>
            @if (slot.pick) {
              <p class="text-xs text-sabios-primary font-semibold inline-flex items-center gap-1.5 truncate">
                @if (slot.pick.crestUrl) {
                  <img [src]="slot.pick.crestUrl" alt="" class="w-4 h-4 object-contain" />
                } @else if (slot.pick.teamCode) {
                  <span class="text-base leading-none">{{ slot.pick.teamCode | flag }}</span>
                }
                <span class="truncate">{{ slot.pick.text }}</span>
              </p>
            } @else {
              <p class="text-xs text-sabios-muted">{{ slot.summary || slot.description }}</p>
            }
          </div>
          @if (canShareLeagueTable(slot)) {
            <!-- Share the predicted final table (PLATINUM league_table). Stops the
                 row click so it shares instead of opening the editor. -->
            <span
              role="button"
              (click)="shareLeagueTable($event)"
              [attr.aria-disabled]="isSharingTable"
              [attr.aria-label]="'Compartir mi clasificación'"
              class="sb-press shrink-0 inline-flex items-center gap-1.5 pl-2.5 pr-3 py-1.5 rounded-full
                     text-sabios-primary text-xs font-extrabold tracking-wide"
              [class.opacity-50]="isSharingTable"
              [class.pointer-events-none]="isSharingTable"
              style="background: var(--sb-grad-gold); box-shadow: var(--sb-elev-2);">
              <ion-icon [name]="isSharingTable ? 'hourglass-outline' : 'share-social-outline'" class="text-sm"></ion-icon>
              Compartir
            </span>
          } @else if (slot.comingSoon) {
            <span class="text-[10px] font-bold uppercase tracking-wider text-sabios-muted">Próximamente</span>
          } @else if (isSlotLocked(slot)) {
            <ion-icon name="lock-closed" class="text-sabios-muted"></ion-icon>
          } @else if (globalLocked() && slot.type !== 'month_mvp') {
            <ion-icon name="people" class="text-sabios-muted" title="Ver predicciones de la liga"></ion-icon>
          } @else {
            <ion-icon name="chevron-forward" class="text-sabios-muted"></ion-icon>
          }
        </button>
      }
    </div>

    <!-- Group winners — World Cup only; club competitions (PD/CL) have no group stage. -->
    @if (isWorldCup(league)) {
    <div class="flex items-center gap-3 mt-6 mb-2 px-2">
      <h2 class="font-display text-base font-extrabold text-sabios-primary tracking-tight">
        Por grupos
      </h2>
      <div class="flex-1 h-[2px] bg-sabios-gold/60 rounded-full"></div>
    </div>
    <div class="mx-2 grid grid-cols-4 gap-2">
      @for (g of groups; track g) {
        <div
          class="relative rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5
                 flex flex-col overflow-hidden transition-all">
          @if (groupLocked(g)) {
            <ion-icon
              name="lock-closed"
              class="absolute top-1 right-1 z-10 text-[11px] text-sabios-muted pointer-events-none"></ion-icon>
          }
          <button
            type="button"
            (click)="openGroupSlot(g)"
            class="flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5
                   hover:-translate-y-0.5 active:scale-95 transition-all">
            <span class="font-display text-2xl font-extrabold
                         bg-sabios-gold bg-clip-text text-transparent leading-none">{{ g }}</span>
            <span class="text-[9px] uppercase tracking-wider text-sabios-muted font-bold">Grupo</span>
            @if (groupWinnerPicks[g]; as gp) {
              <div class="flex flex-col items-center mt-1 gap-0.5 text-[9px] font-bold tracking-wider">
                @if (gp.first; as t) {
                  <span class="inline-flex items-center gap-0.5 text-sabios-primary">
                    <span class="text-[10px] leading-none">1º</span>
                    <span class="text-[11px]">{{ t.code | flag }}</span>
                    <span>{{ t.code }}</span>
                  </span>
                }
                @if (gp.second; as t) {
                  <span class="inline-flex items-center gap-0.5 text-sabios-primary">
                    <span class="text-[10px] leading-none">2º</span>
                    <span class="text-[11px]">{{ t.code | flag }}</span>
                    <span>{{ t.code }}</span>
                  </span>
                }
              </div>
            }
          </button>
          <button
            type="button"
            (click)="openGroupThirdSlot(g)"
            [class.opacity-60]="isGroupThirdLocked()"
            class="flex flex-col items-center justify-center gap-0.5 px-1.5 py-1.5
                   border-t border-slate-100 bg-sabios-bg/60
                   text-[9.5px] font-bold tracking-wider uppercase
                   text-sabios-primary hover:bg-sabios-bg active:scale-95 transition-all">
            @if (isGroupThirdLocked()) {
              <span class="inline-flex items-center gap-1">
                <span aria-hidden="true">🔒</span>
                <span>3º</span>
                <app-pro-badge></app-pro-badge>
              </span>
            } @else {
              @if (groupThirdPicks[g]; as t) {
                <span class="inline-flex items-center gap-0.5 text-sabios-primary normal-case">
                  <span class="text-[10px] leading-none">3º</span>
                  <span class="text-[11px]">{{ t.code | flag }}</span>
                  <span class="tracking-wider uppercase">{{ t.code }}</span>
                </span>
              } @else {
                <span class="inline-flex items-center gap-1">
                  <span aria-hidden="true">🥉</span>
                  <span>+ 3º</span>
                </span>
              }
            }
          </button>
        </div>
      }
    </div>
    }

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
      <!-- Matchday accordion list, styled to match "Predicciones globales" — one
           rounded white card with rows separated by border, each row is a
           click-to-toggle accordion header showing the matchday + counts. -->
      <div class="mx-2 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
        @for (md of matchdays; track md) {
          <div class="border-t border-slate-100 first:border-t-0">
            <button
              type="button"
              (click)="toggleMatchday(md)"
              class="w-full flex items-center gap-3 px-4 py-3
                     hover:bg-sabios-bg transition-colors text-left">
              <div class="w-11 h-11 rounded-xl bg-sabios-bg flex items-center justify-center text-2xl">
                {{ matchdayEmoji(md) }}
              </div>
              <div class="flex-1 min-w-0">
                <h3 class="font-bold text-sabios-primary truncate">{{ matchdayLabel(md) }}</h3>
                <p class="text-xs text-sabios-muted">
                  {{ matchesByMatchday[md].length }} partidos
                  @if (predictedCountForMatchday(md); as n) {
                    @if (n > 0) {
                      · <span class="text-sabios-success font-semibold">{{ n }} predichos</span>
                    }
                  }
                </p>
              </div>
              <ion-icon
                name="chevron-down"
                class="text-sabios-muted transition-transform"
                [class.rotate-180]="openMatchdays[md]"></ion-icon>
            </button>

            @if (openMatchdays[md]) {
              <div class="bg-sabios-bg/40">
                @for (m of matchesByMatchday[md]; track m.id) {
                  <button
                    type="button"
                    (click)="openMatchExact(m)"
                    class="w-full flex items-center gap-3 px-4 py-2.5 border-t border-slate-100
                           hover:bg-white transition-colors text-left">
                    <div class="flex items-center gap-1.5 min-w-0 flex-1">
                      @if (teamCrest(m.homeTeamId); as crest) {
                        <img [src]="crest" alt="" class="w-5 h-5 object-contain" />
                      } @else {
                        <span class="text-xl leading-none">{{ teamCode(m.homeTeamId) | flag }}</span>
                      }
                      <span class="font-extrabold text-xs tracking-wider text-sabios-primary">
                        {{ teamCode(m.homeTeamId) }}
                      </span>
                      <span class="text-sabios-muted text-xs mx-1">vs</span>
                      @if (teamCrest(m.awayTeamId); as crest) {
                        <img [src]="crest" alt="" class="w-5 h-5 object-contain" />
                      } @else {
                        <span class="text-xl leading-none">{{ teamCode(m.awayTeamId) | flag }}</span>
                      }
                      <span class="font-extrabold text-xs tracking-wider text-sabios-primary">
                        {{ teamCode(m.awayTeamId) }}
                      </span>
                    </div>
                    <div class="flex flex-col items-end shrink-0 gap-0.5">
                      <span class="text-[10px] text-sabios-muted uppercase tracking-wider">
                        {{ kickoffLabel(m) }}
                      </span>
                      @if (matchExactPicks[m.id]; as p) {
                        <span class="inline-flex items-center gap-1 text-[11px] font-bold text-sabios-primary">
                          <span aria-hidden="true">🎯</span>
                          {{ p.homeGoals }}–{{ p.awayGoals }}
                        </span>
                      }
                      <div class="flex items-center gap-1">
                        @if (rowLocked(m, md)) {
                          <app-locked-tag></app-locked-tag>
                        }
                        <ion-icon name="chevron-forward" class="text-sabios-muted text-sm"></ion-icon>
                      </div>
                    </div>
                  </button>
                }
              </div>
            }
          </div>
        }
      </div>
    }
  `,
})
export class PredictionsSegmentComponent extends BaseComponent implements OnInit, OnChanges {
  @Input() public leagueId: string | null = null;

  private readonly router = inject(Router);
  private readonly tournamentApi = inject(TournamentApi);
  private readonly leagueApi = inject(LeagueApi);
  private readonly predictionApi = inject(PredictionApi);
  private readonly transloco = inject(TranslocoService);
  private readonly toast = inject(Toast);
  private readonly alert = inject(Alert);
  private readonly shareService = inject(PredictionShareService);
  private readonly teamNamePipe = new TeamNamePipe();
  private readonly flagPipe = new FlagPipe();

  /** Ordered teams of the user's `league_table` prediction (1st → last), kept so
   *  the share card can render the whole predicted table. Empty until placed. */
  private leagueTableTeams: Team[] = [];
  /** Guards the league-table share button while a card renders + hands off. */
  protected isSharingTable = false;

  /** Programmatic Spanish translation helper for slot summaries. */
  private spanishName(code: string | null | undefined, fallback?: string | null): string {
    return this.teamNamePipe.transform(code, fallback ?? null);
  }

  /** Per-instance copy so we can attach `pick` summaries without leaking.
   *  Defaults to the World Cup set; re-scoped to the club-competition set once
   *  the league loads (see {@link rebuildGlobalSlots}). */
  public globalSlots: PredictionSlot[] = GLOBAL_SLOT_TEMPLATES.map((s) => ({ ...s }));
  public readonly groups = GROUP_KEYS;
  public matchdays: string[] = [];
  /** matchId -> user's saved match_exact pick (used to show "3-1" on each per-match row). */
  public matchExactPicks: Record<string, MatchExactPayload> = {};
  public matchesByMatchday: Record<string, Match[]> = {};
  /** Open/closed state per matchday accordion row. All closed by default
   *  so the user can drill into one without scrolling 100 matches. */
  public openMatchdays: Record<string, boolean> = {};

  protected toggleMatchday(md: string): void {
    this.openMatchdays = { ...this.openMatchdays, [md]: !this.openMatchdays[md] };
  }

  protected matchdayEmoji(md: string): string {
    const up = (md || '').toUpperCase();
    if (/^MD\d+$/.test(up)) return '⚽';
    if (up.startsWith('R16')) return '🎯';
    if (up.startsWith('QF'))  return '🏟️';
    if (up.startsWith('SF'))  return '🥈';
    if (up === 'FINAL')       return '🏆';
    if (up.startsWith('3RD')) return '🥉';
    return '⚽';
  }

  protected predictedCountForMatchday(md: string): number {
    const ms = this.matchesByMatchday[md] || [];
    let count = 0;
    for (const m of ms) {
      if (this.matchExactPicks[m.id]) count++;
    }
    return count;
  }
  public teams: Team[] = [];
  public players: Player[] = [];
  public league: League | null = null;

  /** Current user's predictions in this league (raw). */
  private predictions: Prediction[] = [];

  /** Pre-computed group-winner picks keyed by group ('A'..'H'). */
  public groupWinnerPicks: Record<string, { first?: Team; second?: Team }> = {};
  public groupThirdPicks: Record<string, Team | undefined> = {};

  /** Count of distinct months the user has a `month_mvp` pick for. */
  private monthMvpCount = 0;

  public ngOnInit(): void {
    if (this.leagueId) {
      this.subscribe(this.leagueApi.byId$(this.leagueId), (l) => {
        this.league = l;
        // Competition may arrive after matches — re-scope the accordion to this
        // league's competition so a WC league never shows PD/CL fixtures (and v.v.).
        this.rebuildMatchdays(this.rawMatches);
        // Re-scope the global slots to this league's competition (WC vs club),
        // then re-attach the user's picks to the new slot set.
        this.rebuildGlobalSlots();
        this.recomputeSummaries();
      });
      this.subscribe(this.predictionApi.byLeague$(this.leagueId), (preds) => {
        this.predictions = preds;
        this.recomputeSummaries();
      });
    }
    this.subscribe(this.tournamentApi.teams$(), (t) => {
      this.teams = t;
      this.recomputeSummaries();
    });
    this.subscribe(this.tournamentApi.players$(), (p) => {
      this.players = p;
      this.recomputeSummaries();
    });
    this.subscribe(this.tournamentApi.matches$(), (matches) => {
      this.rawMatches = matches;
      this.rebuildMatchdays(matches);
    });
    defer(async () => {
      try {
        const tasks: Array<Promise<unknown>> = [
          this.tournamentApi.fetchMatches(),
          this.tournamentApi.fetchTeams(),
          this.tournamentApi.fetchPlayers(),
        ];
        if (this.leagueId) {
          tasks.push(this.predictionApi.fetchForLeague(this.leagueId));
        }
        await Promise.all(tasks);
      } catch {
        // Silent: store-subscriptions will hydrate when data lands.
      }
    });
  }

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes['leagueId'] && !changes['leagueId'].firstChange && this.leagueId) {
      defer(async () => {
        try {
          await this.predictionApi.fetchForLeague(this.leagueId!);
        } catch {
          // Silent.
        }
      });
    }
  }

  /**
   * Re-scopes {@link globalSlots} to the league's competition:
   * <ul>
   *   <li><b>WC</b> → the historical World Cup globals.</li>
   *   <li><b>PD</b> (LaLiga) → the league final-table globals (Europa /
   *       Conference / relegation / coach / month MVP).</li>
   *   <li><b>CL</b> (Champions) → its own knockout-shaped set (finalist /
   *       semifinalists / UEFA Player of the Season / exact final score), with
   *       no Europa/Conference/relegation/league-third/coach/month props.</li>
   * </ul>
   * Existing pick summaries are dropped here and re-attached by the next
   * {@link recomputeSummaries} pass.
   */
  private rebuildGlobalSlots(): void {
    const template = this.pickGlobalTemplate();
    this.globalSlots = template.map((s) => ({ ...s }));
  }

  /** The slot template for the league's competition (WC / PD / CL). */
  private pickGlobalTemplate(): ReadonlyArray<Readonly<PredictionSlot>> {
    switch (competitionOf(this.league)) {
      case 'WC': return GLOBAL_SLOT_TEMPLATES;
      case 'CL': return CHAMPIONS_GLOBAL_SLOT_TEMPLATES;
      default:   return LEAGUE_GLOBAL_SLOT_TEMPLATES; // PD (LaLiga) — unchanged.
    }
  }

  /**
   * Walks the user's predictions and attaches a `pick` summary to each
   * global slot, and fills the group / match maps consumed by the template.
   */
  private recomputeSummaries(): void {
    const teamById = new Map(this.teams.map((t) => [t.id, t]));
    const playerById = new Map(this.players.map((p) => [p.id, p]));

    // Reset all summaries (so picks vanish when the user clears their prediction).
    for (const slot of this.globalSlots) slot.pick = undefined;
    this.groupWinnerPicks = {};
    this.groupThirdPicks = {};
    this.matchExactPicks = {};
    this.monthMvpCount = 0;

    for (const p of this.predictions) {
      const payload = parsePayload(p);
      if (!payload) continue;
      switch (p.type) {
        case 'tournament_winner': {
          const team = teamById.get((payload as TournamentWinnerPayload).teamId);
          this.setSlotPick('tournament_winner', team ? { teamCode: team.code, crestUrl: team.crestUrl, text: this.spanishName(team.code, team.name) } : undefined);
          break;
        }
        case 'top_scorer': {
          const player = playerById.get((payload as TopScorerPayload).playerId);
          this.setSlotPick('top_scorer', this.buildPlayerPick(player, teamById));
          break;
        }
        case 'mvp': {
          const player = playerById.get((payload as MvpPayload).playerId);
          this.setSlotPick('mvp', this.buildPlayerPick(player, teamById));
          break;
        }
        case 'golden_glove': {
          const player = playerById.get((payload as GoldenGlovePayload).playerId);
          this.setSlotPick('golden_glove', this.buildPlayerPick(player, teamById));
          break;
        }
        case 'top_assister': {
          const player = playerById.get((payload as TopAssisterPayload).playerId);
          this.setSlotPick('top_assister', this.buildPlayerPick(player, teamById));
          break;
        }
        case 'best_young_player': {
          const player = playerById.get((payload as BestYoungPlayerPayload).playerId);
          this.setSlotPick('best_young_player', this.buildPlayerPick(player, teamById));
          break;
        }
        case 'group_winner': {
          const gw = payload as GroupWinnerPayload;
          this.groupWinnerPicks[gw.groupKey] = {
            first: teamById.get(gw.firstTeamId),
            second: teamById.get(gw.secondTeamId),
          };
          break;
        }
        case 'group_third': {
          const gt = payload as GroupThirdPayload;
          this.groupThirdPicks[gt.groupKey] = teamById.get(gt.teamId);
          break;
        }
        case 'match_exact': {
          const me = payload as MatchExactPayload;
          this.matchExactPicks[me.matchId] = me;
          break;
        }
        case 'match_mvp': {
          // Per-match MVP picks aren't surfaced in this listing — the user
          // sees them on the match detail page. Skip silently.
          break;
        }
        case 'final_matchup': {
          const fm = payload as FinalMatchupPayload;
          const a = teamById.get(fm.teamAId);
          const b = teamById.get(fm.teamBId);
          if (a && b) {
            this.setSlotPick('final_matchup', {
              text: `${a.code} vs ${b.code}`,
            });
          }
          break;
        }
        case 'top_scorer_team': {
          const team = teamById.get((payload as TopScorerTeamPayload).teamId);
          this.setSlotPick('top_scorer_team',
            team ? { teamCode: team.code, crestUrl: team.crestUrl, text: this.spanishName(team.code, team.name) } : undefined);
          break;
        }
        case 'semifinalists': {
          const sf = payload as SemifinalistsPayload;
          const codes = (sf.teamIds ?? [])
            .map((id) => teamById.get(id)?.code)
            .filter((c): c is string => !!c);
          if (codes.length > 0) {
            this.setSlotPick('semifinalists', { text: codes.join(' · ') });
          }
          break;
        }
        case 'third_place': {
          const team = teamById.get((payload as ThirdPlacePayload).teamId);
          this.setSlotPick('third_place',
            team ? { teamCode: team.code, crestUrl: team.crestUrl, text: this.spanishName(team.code, team.name) } : undefined);
          break;
        }
        case 'silver_ball': {
          const player = playerById.get((payload as SilverBallPayload).playerId);
          this.setSlotPick('silver_ball', this.buildPlayerPick(player, teamById));
          break;
        }
        case 'match_cards': {
          // Per-match card predictions aren't surfaced in this listing —
          // the user sees them on the match detail page. Skip silently.
          break;
        }
        case 'final_score': {
          const fs = payload as FinalScorePayload;
          this.setSlotPick('final_score', { text: `${fs.homeGoals}–${fs.awayGoals}` });
          break;
        }
        // --- Club competition (LaLiga / Champions) globals ---
        case 'league_winner':
        case 'league_runner_up':
        case 'league_third': {
          const team = teamById.get((payload as LeagueWinnerPayload).teamId);
          this.setSlotPick(p.type,
            team ? { teamCode: team.code, crestUrl: team.crestUrl, text: this.spanishName(team.code, team.name) } : undefined);
          break;
        }
        case 'league_europa':
        case 'league_conference':
        case 'league_relegation': {
          const set = payload as LeagueTeamSetPayload;
          const codes = (set.teamIds ?? [])
            .map((id) => teamById.get(id)?.code)
            .filter((c): c is string => !!c);
          if (codes.length > 0) {
            this.setSlotPick(p.type, { text: codes.join(' · ') });
          }
          break;
        }
        case 'league_table': {
          // Ordered final standings — summarise as the champion (1st) + a count
          // of teams ordered, mirroring how `prediction-describe` renders it.
          const set = payload as LeagueTeamSetPayload;
          const ids = set.teamIds ?? [];
          // Keep the full ordered team list so the share card can render the
          // whole predicted table (resolved 1st → last, dropping unknown ids).
          this.leagueTableTeams = ids
            .map((id) => teamById.get(id))
            .filter((t): t is Team => !!t);
          if (ids.length > 0) {
            const champion = teamById.get(ids[0]);
            const text = champion
              ? `${this.spanishName(champion.code, champion.name)} · ${ids.length} equipos`
              : `${ids.length} equipos ordenados`;
            this.setSlotPick('league_table',
              champion ? { teamCode: champion.code, crestUrl: champion.crestUrl, text } : { text });
          }
          break;
        }
        case 'coach_sacked': {
          const team = teamById.get((payload as CoachSackedPayload).teamId);
          this.setSlotPick('coach_sacked',
            team ? { teamCode: team.code, crestUrl: team.crestUrl, text: this.spanishName(team.code, team.name) } : undefined);
          break;
        }
        case 'month_mvp': {
          // One pick per month — surface a small count so the user sees progress.
          const mp = payload as MonthMvpPayload;
          if (mp.playerId) this.monthMvpCount++;
          break;
        }
      }
    }
    // month_mvp: summarise as a count of months picked (multiple targetIds).
    if (this.monthMvpCount > 0) {
      this.setSlotPick('month_mvp', { text: `${this.monthMvpCount} ${this.monthMvpCount === 1 ? 'mes' : 'meses'}` });
    }
    // Replace the slots array reference so OnPush change detection picks up.
    this.globalSlots = this.globalSlots.map((s) => ({ ...s }));
    this.cdr.markForCheck();
  }

  private setSlotPick(type: PredictionType, pick: SlotPick | undefined): void {
    const slot = this.globalSlots.find((s) => s.type === type);
    if (slot) slot.pick = pick;
  }

  /** True once the user has placed (and we resolved) a `league_table` pick with
   *  at least one ordered team — gates the "compartir" button on that slot. */
  protected canShareLeagueTable(slot: PredictionSlot): boolean {
    return slot.type === 'league_table' && this.leagueTableTeams.length > 0;
  }

  /**
   * Renders the user's predicted final table into a branded image and opens the
   * share sheet. On-demand only (never on render). Reuses the same canvas
   * pipeline + hashtag-before-URL caption as the other share cards. `$event`
   * stops the slot row's click from also opening the editor.
   */
  protected async shareLeagueTable(event: Event): Promise<void> {
    event.stopPropagation();
    if (this.leagueTableTeams.length === 0 || this.isSharingTable) return;
    this.isSharingTable = true;
    this.cdr.markForCheck();
    try {
      await this.shareService.shareLeagueTablePrediction({
        leagueName: this.league?.name ?? 'Sabios',
        rows: this.leagueTableTeams.map((team, i) => ({
          position: i + 1,
          name: this.spanishName(team.code, team.name),
          code: team.code,
          // Club crest (PD/CL). The service loads it CORS-clean and falls back
          // to the code badge per-row if it can't, so passing it is always safe.
          crestUrl: team.crestUrl ?? null,
        })),
      });
    } catch (err) {
      if (err instanceof ShareFallbackError) {
        await this.toast.show(this.transloco.translate('share.fallbackToast'), 'info');
      } else {
        await this.toast.show(this.transloco.translate('common.error'), 'error');
      }
    } finally {
      this.isSharingTable = false;
      this.cdr.markForCheck();
    }
  }

  private buildPlayerPick(player: Player | undefined, teamById: Map<string, Team>): SlotPick | undefined {
    if (!player) return undefined;
    const team = teamById.get(player.teamId);
    const codePart = team ? ` — ${team.code}` : '';
    return { teamCode: team?.code, crestUrl: team?.crestUrl, text: `${player.name}${codePart}` };
  }

  protected matchdayLabel(md: string): string {
    return matchdayLabel(md);
  }

  protected teamCode(teamId: string | undefined): string {
    if (!teamId) return '';
    return this.teams.find((t) => t.id === teamId)?.code ?? '';
  }

  /** Club crest URL for a team (LaLiga/Champions); null for WC countries → flag. */
  protected teamCrest(teamId: string | undefined): string | null {
    if (!teamId) return null;
    return this.teams.find((t) => t.id === teamId)?.crestUrl ?? null;
  }

  protected kickoffLabel(m: Match): string {
    return m.kickoffAt ? formatKickoff(m.kickoffAt, { withZone: false }) : '';
  }

  protected isMatchLocked(m: Match): boolean {
    return isMatchLocked(m);
  }

  /** True for World Cup leagues (group stage + per-match locking). */
  protected isWorldCup(league: League | null | undefined): boolean {
    return isWorldCup(league);
  }

  /**
   * Whether a per-match row is locked (→ read-only reveal). World Cup keeps the
   * per-match kickoff rule; club competitions (PD/CL) use fantasy-style jornada
   * locking, so the whole matchday locks once its first fixture kicks off
   * ({@link matchdayLocked}). Both decisions mirror the backend's
   * `UserPredictionsController.matchLocked`.
   */
  protected rowLocked(m: Match, md: string): boolean {
    if (!isWorldCup(this.league)) {
      return matchdayLocked(md, this.matchesByMatchday[md] ?? [], this.league, new Date(), m.seasonId);
    }
    return isMatchLocked(m);
  }

  protected isSlotLocked(slot: PredictionSlot): boolean {
    if (slot.platinumOnly) {
      // PLATINUM-only slots are locked unless league is PLATINUM.
      return !isPlatinum(this.league);
    }
    return !!slot.proOnly && isLeagueFree(this.league);
  }

  /** Returns true if the current league is platinum (unused, but kept for future). */
  protected isPlatinum(): boolean {
    return isPlatinum(this.league);
  }

  /** Raw fixtures — used to detect whether the tournament has kicked off. */
  private allMatches: Match[] = [];
  /** Unfiltered matches from the global store; re-scoped per competition on rebuild. */
  private rawMatches: Match[] = [];

  /** A fixture has kicked off if it is live/finished, or scheduled past kickoff. */
  private hasKickedOff(m: Match): boolean {
    return (
      m.status === 'live' ||
      m.status === 'finished' ||
      (m.status === 'scheduled' && !!m.kickoffAt && serverTime(m.kickoffAt) <= Date.now())
    );
  }

  /**
   * True once the tournament has started — i.e. any fixture has kicked off.
   * Drives the switch from "edit" to "reveal everyone's picks" on the GLOBAL
   * slots (champion, pichichi, …).
   */
  protected tournamentStarted(): boolean {
    return this.allMatches.some((m) => this.hasKickedOff(m));
  }

  /**
   * True once group {@code g}'s first group-stage fixture has kicked off. Each
   * group's 1º/2º/3º bets close with that group's own opening match, so the
   * group slots flip to "reveal" independently of the rest of the tournament.
   */
  protected groupStarted(g: string): boolean {
    const ids = new Set(this.teams.filter((t) => t.groupKey === g).map((t) => t.id));
    if (ids.size === 0) return false;
    return this.allMatches.some(
      (m) => m.stage === 'group' && (ids.has(m.homeTeamId) || ids.has(m.awayTeamId)) && this.hasKickedOff(m),
    );
  }

  /**
   * Global slots are "locked" (→ reveal) once the tournament starts, UNLESS a
   * PLATINUM owner reopened the globals scope for this league. Mirrors the
   * backend's `globalLockedForLeague`. When reopened we must route to `predict`
   * (editable), not `reveal` — otherwise the reveal page, which the backend now
   * reports as not-locked, bounces straight back to predict and the back button
   * ping-pongs between the two.
   */
  protected globalLocked(): boolean {
    return this.tournamentStarted() && !this.league?.globalsReopened;
  }

  /** A group slot is "locked" (→ reveal) once it starts, UNLESS the owner reopened groups. */
  protected groupLocked(g: string): boolean {
    return this.groupStarted(g) && !this.league?.groupsReopened;
  }

  private rebuildMatchdays(matches: Match[]): void {
    // Scope to the league's competition (default WC) so fixtures from other
    // competitions never bleed into this league's jornada accordion.
    const code = competitionOf(this.league);
    const scoped = matches.filter((m) => (m.competitionCode ?? 'WC') === code);
    this.allMatches = scoped;
    const grouped: Record<string, Match[]> = {};
    for (const m of scoped) {
      const key = m.matchday || 'OTHER';
      (grouped[key] ??= []).push(m);
    }
    for (const key of Object.keys(grouped)) {
      grouped[key].sort((a, b) => new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime());
    }
    this.matchesByMatchday = grouped;
    this.matchdays = Object.keys(grouped).sort((a, b) => matchdayOrder(a) - matchdayOrder(b));
  }

  protected async openSlot(slot: PredictionSlot): Promise<void> {
    if (!this.leagueId) return;
    if (slot.comingSoon) {
      // Not yet wired to a predict-page picker (e.g. the full-table picker).
      return;
    }
    if (this.isSlotLocked(slot)) {
      // Tier-gated for this league → still route to the upgrade upsell.
      await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
      return;
    }
    // month_mvp is NOT closed when the tournament starts: each month locks
    // independently at its own first match. Always route to the editor, which
    // shows the per-month selector (open months editable, started months
    // locked + revealing everyone's pick) inside.
    if (this.globalLocked() && slot.type !== 'month_mvp') {
      // Bets are locked — show what every league member picked.
      await this.router.navigate(['/leagues', this.leagueId, 'reveal', slot.type]);
      return;
    }
    await this.router.navigate(['/leagues', this.leagueId, 'predict', slot.type]);
  }

  /** True once the user has placed at least one global prediction. */
  protected hasGlobalPicks(): boolean {
    return this.globalSlots.some((s) => !!s.pick);
  }

  /**
   * Bundles ALL the user's global predictions into a single branded image and
   * opens the native/web share sheet — organic growth, same play as the
   * per-match share but for the whole globals board at once. Rows are built
   * from the already-computed slot picks so the image mirrors the on-screen list.
   */
  protected async shareGlobals(): Promise<void> {
    const rows: GlobalSummaryRow[] = this.globalSlots
      .filter((s) => !!s.pick)
      .map((s) => ({
        emoji: s.emoji,
        label: s.label,
        parts: [{
          flag: s.pick!.teamCode ? this.flagPipe.transform(s.pick!.teamCode) : undefined,
          label: s.pick!.text ?? '',
        }],
      }));
    if (rows.length === 0) return;
    try {
      await this.shareService.shareGlobalsSummary({ rows });
    } catch (err) {
      if (err instanceof ShareFallbackError) {
        await this.toast.show('Imagen descargada. Compártela con el texto copiado.', 'info');
        return;
      }
      await this.alert.show({ header: 'Compartir', message: 'No se pudo compartir la imagen.', buttons: ['OK'] });
    }
  }

  protected async openGroupSlot(group: string): Promise<void> {
    if (!this.leagueId) return;
    const action = this.groupLocked(group) ? 'reveal' : 'predict';
    await this.router.navigate(['/leagues', this.leagueId, action, 'group_winner'], {
      queryParams: { group },
    });
  }

  /**
   * `group_third` is PRO/PLATINUM-only. Free leagues are redirected to the
   * upgrade page. The 🔒 + PRO badge in the template signals that, but we
   * also enforce on click in case the user gets there from a deep link.
   */
  protected isGroupThirdLocked(): boolean {
    return isLeagueFree(this.league);
  }

  protected async openGroupThirdSlot(group: string): Promise<void> {
    if (!this.leagueId) return;
    if (this.isGroupThirdLocked()) {
      await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
      return;
    }
    const action = this.groupLocked(group) ? 'reveal' : 'predict';
    await this.router.navigate(['/leagues', this.leagueId, action, 'group_third'], {
      queryParams: { group },
    });
  }

  protected async openMatchExact(m: Match): Promise<void> {
    if (!this.leagueId) return;
    // Open the full match-detail page (joker, tarjetas, MVP, "quién acertó"),
    // scoped to this league so its pill strip is hidden — same screen as the
    // global "Partidos" tab. Locked matches still open for viewing results.
    await this.router.navigate(['/matches', m.id], {
      queryParams: { leagueId: this.leagueId },
    });
  }
}
