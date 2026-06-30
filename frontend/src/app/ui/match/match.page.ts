import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { AvatarComponent } from '@app/ui/shared/components/avatar.component';
import { PointsPillComponent } from '@app/ui/shared/components/points-pill.component';
import { FlagPipe } from '@app/ui/shared/components/flag.pipe';
import { ReactionBarComponent } from '@app/ui/shared/components/reaction-bar.component';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';
import { ReactionApi } from '@domain/service/api/reaction.api';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';
import { uuid } from '@domain/function/uuid.helper';
import { serverTime, formatKickoff } from '@domain/function/date.helper';
import { MatchApi } from '@domain/service/api/match.api';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { PredictionApi } from '@domain/service/api/prediction.api';
import { TeamStore } from '@domain/store/team.store';
import { PlayerStore } from '@domain/store/player.store';
import { Match } from '@domain/model/match.model';
import { League, isPro } from '@domain/model/league.model';
import { Player } from '@domain/model/player.model';
import {
  Prediction, MatchExactPayload, MatchMvpPayload, MatchCardsPayload, MatchScorerPayload,
  MatchExtraTimeWinnerPayload, MatchPenaltyWinnerPayload,
  MatchPredictionPick, MatchPlatinumPredictionPick, MatchCardsRange,
  parsePayload, serializePayload,
} from '@domain/model/prediction.model';
import { AuthStore } from '@domain/store/auth/auth.store';
import { PlacePrediction } from '@domain/command/prediction.command';
import { PredictionShareService, ShareFallbackError, ShareCardData } from '@domain/service/share/prediction-share.service';

type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';

/** One other member's revealed PLATINUM per-match pick, pre-labelled for display. */
interface RevealPick {
  userId: string;
  displayName: string;
  label: string;
  isJoker: boolean;
  pointsAwarded: number;
}

interface TeamLike { id?: string; code?: string; name?: string; crestUrl?: string }
interface MatchLike {
  id: string;
  matchday?: string | number;
  stage?: string;
  homeTeam?: TeamLike;
  awayTeam?: TeamLike;
  homeGoals?: number | null;
  awayGoals?: number | null;
  kickoffAt?: string;
  status?: MatchStatus;
  totalCards?: number;
  motmPlayerId?: string;
  scorerPlayerIds?: string[];
}

/**
 * Match-detail page. Shows scoreboard + status, the current user's own
 * `match_exact` prediction for this fixture (scoped to a league via a
 * pill strip at the top), and the league-scoped "who picked what" list
 * once the kickoff lock has elapsed.
 *
 * The selected league is sticky across reloads via the `?leagueId=` query
 * param so deep links from a league detail land in the right scope.
 */
@Component({
  selector: 'app-match-detail-page',
  standalone: true,
  imports: [
    CommonModule, FormsModule, IonicModule,
    EmptyStateComponent,
    AppFooterComponent, SabiosHeaderComponent, AvatarComponent, PointsPillComponent, FlagPipe,
    ReactionBarComponent,
    TranslocoModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header backHref="/home/matches" [transparent]="true">
      @if (myPrediction && selectedLeagueId) {
        <ion-button trailing (click)="sharePrediction()" [attr.aria-label]="t('share.button')">
          <ion-icon slot="icon-only" name="share-social-outline"></ion-icon>
        </ion-button>
      }
    </app-sabios-header>
    <ion-content [fullscreen]="true">
      @if (match) {
        <div class="px-4 pt-20 pb-8 text-white text-center sabios-banner">
          <p class="text-xs uppercase tracking-wider opacity-80">{{ stageLabel(match.stage) }}</p>

          <div class="flex items-center justify-around mt-4 gap-3">
            <div class="flex-1 flex flex-col items-center gap-2">
              <span class="text-6xl leading-none">{{ (match.homeTeam?.code || '') | flag }}</span>
              <div class="font-semibold">{{ match.homeTeam?.code }}</div>
            </div>

            <div class="text-5xl font-extrabold leading-none">
              @if (isFinishedOrLive()) {
                {{ match.homeGoals ?? 0 }} : {{ match.awayGoals ?? 0 }}
              } @else {
                {{ t('match.vs') }}
              }
            </div>

            <div class="flex-1 flex flex-col items-center gap-2">
              <span class="text-6xl leading-none">{{ (match.awayTeam?.code || '') | flag }}</span>
              <div class="font-semibold">{{ match.awayTeam?.code }}</div>
            </div>
          </div>

          <div class="mt-4 text-sm opacity-90">
            @if (match.status === 'live') {
              <span class="px-2 py-1 rounded-full bg-sabios-danger font-semibold uppercase tracking-wider text-xs">{{ t('match.live') }}</span>
            } @else if (match.status === 'finished') {
              <span>{{ t('match.finished') }}</span>
            } @else {
              <span>{{ kickoffLabel() }}</span>
            }
          </div>

          <!-- Post-match info badges (cards + MOTM) -->
          @if (isFinishedOrLive()) {
            <div class="flex items-center justify-center gap-3 mt-3 flex-wrap">
              @if (match.totalCards != null) {
                <span class="inline-flex items-center gap-1 px-3 py-1 rounded-full
                             bg-white/20 backdrop-blur-sm text-xs font-bold">
                  <span aria-hidden="true" class="inline-block w-3 h-4 rounded-sm bg-yellow-400 border border-yellow-500"></span>
                  {{ match.totalCards }} {{ t('match.cards') }}
                </span>
              }
              @if (motmPlayerName) {
                <span class="inline-flex items-center gap-1 px-3 py-1 rounded-full
                             bg-white/20 backdrop-blur-sm text-xs font-bold">
                  <span aria-hidden="true" class="text-sm">&#x2B50;</span>
                  {{ t('match.mvp') }} {{ motmPlayerName }}
                </span>
              }
            </div>
          }
        </div>

        <!-- League pill strip (hidden when already scoped to one league) -->
        @if (!scopedToLeague) {
          @if (leagues.length === 0) {
            <div class="px-4 mt-4">
              <div class="sabios-card px-4 py-5 text-center text-sabios-muted text-sm">
                {{ t('match.joinOrCreate') }}
              </div>
            </div>
          } @else {
            <div class="mt-4 px-2">
              <div class="flex gap-2 overflow-x-auto pb-2 px-2 no-scrollbar">
                @for (l of leagues; track l.id) {
                  <button
                    type="button"
                    (click)="selectLeague(l.id)"
                    [class.sabios-league-chip-active]="l.id === selectedLeagueId"
                    class="sabios-league-chip shrink-0">
                    @if (l.crestEmoji) { <span class="mr-1">{{ l.crestEmoji }}</span> }
                    {{ l.name }}
                  </button>
                }
              </div>
            </div>
          }
        }

        <!-- My prediction (league-scoped) — always visually ACTIVE so it
             never blends with the disabled "Quién acertó" lock card. -->
        @if (selectedLeagueId) {
          <div class="px-4 mt-3">
            <h2 class="text-[11px] font-extrabold uppercase tracking-[0.18em] mb-2
                       inline-flex items-center gap-2 text-sabios-primary">
              <span class="text-sabios-accent">⭐</span>
              {{ t('predictions.yourPrediction') }}
            </h2>

            @if (!isLockedYet()) {
              <div class="mb-2 px-3 py-2 rounded-xl bg-sabios-accent/10 ring-1 ring-sabios-accent/20
                          text-xs text-sabios-primary flex items-center gap-2">
                <ion-icon name="time-outline" class="text-sabios-accent text-base shrink-0"></ion-icon>
                <span>{{ t('predictions.editDeadline', { when: kickoffLabel() }) }}</span>
              </div>
            }

            @if (isKnockoutMatch()) {
              <div class="mb-2 px-3 py-2 rounded-xl bg-sabios-primary/5 ring-1 ring-sabios-primary/15
                          text-xs text-sabios-primary flex items-center gap-2">
                <ion-icon name="information-circle-outline" class="text-sabios-accent text-base shrink-0"></ion-icon>
                <span>En eliminatorias el marcador cuenta solo los 90 minutos (sin prórroga ni penaltis).</span>
              </div>
            }

            @if (myPrediction && !editing) {
              <div class="bg-white rounded-2xl ring-2 ring-sabios-accent/70 shadow-sabios-glow
                          px-4 py-4 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                  <span class="font-display font-extrabold text-sabios-primary text-3xl leading-none">
                    {{ myHomeGoals }} <span class="text-sabios-muted text-xl">–</span> {{ myAwayGoals }}
                  </span>
                  @if (myPrediction.isJoker) {
                    <span class="px-2 py-0.5 rounded-full bg-sabios-gold text-sabios-primary text-[10px] font-extrabold uppercase tracking-wider">
                      Joker
                    </span>
                  }
                </div>
                <div class="flex items-center gap-2">
                  @if (myPrediction.pointsAwarded > 0) {
                    <app-points-pill [value]="myPrediction.pointsAwarded" prefix="+"></app-points-pill>
                  }
                  @if (!isLockedYet()) {
                    <button
                      type="button"
                      (click)="startEdit()"
                      aria-label="Editar predicción"
                      class="w-10 h-10 inline-flex items-center justify-center rounded-full
                             bg-sabios-gold text-sabios-primary shadow-sabios-glow
                             hover:brightness-105 active:scale-95 transition-all">
                      <ion-icon name="pencil" class="text-base"></ion-icon>
                    </button>
                  }
                </div>
              </div>

              <!-- Saved knockout-draw add-on (prórroga / penaltis) — a highlighted,
                   screenshot-worthy card, shown only when the saved score is a draw. -->
              @if (isKnockoutMatch() && myHomeGoals === myAwayGoals && (etGoesToPenalties || etWinnerTeamId)) {
                <div class="mt-2 rounded-2xl overflow-hidden ring-1 ring-sabios-accent/40 shadow-sabios-glow
                            bg-white flex items-stretch">
                  <div class="w-1.5 shrink-0 bg-sabios-gold"></div>
                  <div class="flex-1 min-w-0 px-4 py-3 flex items-center gap-3">
                    <span class="text-3xl leading-none">{{ etGoesToPenalties ? '🥅' : '⏱️' }}</span>
                    <div class="flex-1 min-w-0 text-left">
                      <p class="text-[10px] font-extrabold uppercase tracking-[0.15em] text-sabios-gold-dk">
                        {{ etGoesToPenalties ? 'Se decide en los penaltis' : 'Se decide en la prórroga' }}
                      </p>
                      @if (myTieWinnerId(); as wid) {
                        <p class="mt-0.5 font-display font-extrabold text-sabios-primary text-lg leading-tight flex items-center gap-2 truncate">
                          <span class="text-2xl leading-none">{{ teamCodeForId(wid) | flag }}</span>
                          <span class="truncate">Gana {{ teamNameForId(wid) || teamCodeForId(wid) }}</span>
                        </p>
                      } @else {
                        <p class="mt-0.5 text-sm font-semibold text-sabios-muted">Sin ganador elegido</p>
                      }
                    </div>
                    @if (tieWinnerPoints > 0) {
                      <app-points-pill class="shrink-0" [value]="tieWinnerPoints" prefix="+"></app-points-pill>
                    }
                  </div>
                </div>
              }

              @if (!isLockedYet()) {
                <div class="flex justify-center mt-2">
                  @if (isPro(selectedLeague)) {
                    <button
                      type="button"
                      (click)="toggleJoker()"
                      [class]="myPrediction.isJoker
                        ? 'px-4 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-all active:scale-95 bg-sabios-gold text-sabios-primary shadow-sabios-glow'
                        : 'px-4 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-all active:scale-95 bg-transparent text-sabios-muted ring-1 ring-sabios-muted/30 hover:ring-sabios-gold hover:text-sabios-primary'">
                      {{ myPrediction.isJoker ? t('predictions.jokerActive') : t('predictions.jokerActivate') }}
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="jokerUpsell()"
                      class="px-4 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider
                             transition-all active:scale-95 bg-transparent text-sabios-muted/60
                             ring-1 ring-sabios-muted/20">
                      {{ t('predictions.jokerLocked') }} <span class="text-sabios-accent ml-1">{{ t('premium.pro.badge') }}</span>
                    </button>
                  }
                </div>
              }
            } @else if (editing || (!myPrediction && !isLockedYet())) {
              <div class="bg-white rounded-2xl ring-2 ring-sabios-accent/70 shadow-sabios-glow
                          px-4 py-5">
                <p class="text-center text-sm font-bold text-sabios-primary mb-3">
                  {{ t('predictions.exactHint') }}
                </p>
                <div class="flex items-center justify-center gap-3">
                  <input
                    type="number" min="0" max="9" inputmode="numeric"
                    [(ngModel)]="editHome"
                    class="sabios-score-input">
                  <span class="text-sabios-primary font-bold text-2xl">–</span>
                  <input
                    type="number" min="0" max="9" inputmode="numeric"
                    [(ngModel)]="editAway"
                    class="sabios-score-input">
                </div>

                <!-- Knockout draw → predict the extra-time / penalty outcome. -->
                @if (isKnockoutMatch() && isDrawEdit() && homeTeamId() && awayTeamId()) {
                  <div class="mt-5 pt-4 border-t border-slate-100">
                    @if (selectedLeague?.tier === 'free') {
                      <div class="text-center">
                        <div class="text-2xl mb-1">🔒</div>
                        <p class="text-sm font-extrabold text-sabios-primary">¿Empate? Predice la prórroga</p>
                        <p class="text-xs text-sabios-muted mt-1">
                          Quién gana en la prórroga (PRO) y, en PLATINUM, si se decide en penaltis y quién los gana.
                        </p>
                        <button type="button" (click)="navigateToUpgrade()"
                          class="mt-3 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl
                                 bg-sabios-gold text-sabios-primary font-extrabold text-sm shadow-sabios-glow active:scale-[0.98]">
                          <ion-icon name="sparkles"></ion-icon> Activar PRO
                        </button>
                      </div>
                    } @else {
                      <div class="text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-accent mb-2 text-center">
                        ⏱️ Ganador en la prórroga
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <button type="button" (click)="pickExtraTimeWinner(homeTeamId())"
                          [class]="propBtnClass(etWinnerTeamId === homeTeamId())">
                          <span class="text-3xl leading-none">{{ (match?.homeTeam?.code || '') | flag }}</span>
                          <span class="text-xs font-extrabold tracking-wider text-sabios-primary">{{ match?.homeTeam?.code }}</span>
                        </button>
                        <button type="button" (click)="pickExtraTimeWinner(awayTeamId())"
                          [class]="propBtnClass(etWinnerTeamId === awayTeamId())">
                          <span class="text-3xl leading-none">{{ (match?.awayTeam?.code || '') | flag }}</span>
                          <span class="text-xs font-extrabold tracking-wider text-sabios-primary">{{ match?.awayTeam?.code }}</span>
                        </button>
                      </div>
                      @if (selectedLeague?.tier === 'platinum') {
                        <button type="button" (click)="pickPenalties()"
                          [class]="etGoesToPenalties
                            ? 'mt-2 w-full py-2.5 rounded-xl ring-2 ring-sabios-gold bg-sabios-gold/20 font-extrabold text-sabios-primary active:scale-[0.98] transition-all'
                            : 'mt-2 w-full py-2.5 rounded-xl ring-1 ring-black/5 bg-white font-extrabold text-sabios-primary active:scale-[0.98] transition-all'">
                          🥅 Se decide en penaltis
                        </button>
                      } @else {
                        <!-- PRO: penalties is a PLATINUM perk — shown locked to drive the upsell. -->
                        <button type="button" (click)="navigateToUpgrade()"
                          class="mt-2 w-full py-2.5 rounded-xl ring-1 ring-black/5 bg-sabios-bg/60
                                 font-extrabold text-sabios-muted active:scale-[0.98] transition-all
                                 flex items-center justify-center gap-2">
                          <ion-icon name="lock-closed"></ion-icon>
                          🥅 Se decide en penaltis
                          <span class="px-2 py-0.5 rounded-full bg-sabios-primary/10 text-sabios-primary text-[9px] font-extrabold uppercase tracking-wider">Platinum</span>
                        </button>
                      }
                      <p class="text-[11px] text-sabios-muted mt-2 text-center">
                        Obligatorio para guardar — solo puntúa si el partido acaba en empate.
                      </p>

                      @if (selectedLeague?.tier === 'platinum' && etGoesToPenalties) {
                        <div class="text-[11px] uppercase tracking-[0.18em] font-extrabold text-sabios-accent mt-4 mb-2 text-center">
                          🎯 Ganador en los penaltis
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                          <button type="button" (click)="pickPenaltyWinner(homeTeamId())"
                            [class]="propBtnClass(penWinnerTeamId === homeTeamId())">
                            <span class="text-3xl leading-none">{{ (match?.homeTeam?.code || '') | flag }}</span>
                            <span class="text-xs font-extrabold tracking-wider text-sabios-primary">{{ match?.homeTeam?.code }}</span>
                          </button>
                          <button type="button" (click)="pickPenaltyWinner(awayTeamId())"
                            [class]="propBtnClass(penWinnerTeamId === awayTeamId())">
                            <span class="text-3xl leading-none">{{ (match?.awayTeam?.code || '') | flag }}</span>
                            <span class="text-xs font-extrabold tracking-wider text-sabios-primary">{{ match?.awayTeam?.code }}</span>
                          </button>
                        </div>
                      }
                    }
                  </div>
                }

                <div class="mt-4 flex items-center gap-2">
                  @if (editing && myPrediction) {
                    <button
                      type="button"
                      (click)="cancelEdit()"
                      class="flex-1 py-2.5 rounded-xl bg-sabios-bg text-sabios-primary font-semibold
                             hover:brightness-95 active:scale-[0.98] transition-all">
                      {{ t('common.cancel') }}
                    </button>
                  }
                  <button
                    type="button"
                    (click)="submitPrediction()"
                    [disabled]="!isReadyToSubmit()"
                    class="flex-1 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                           font-extrabold tracking-wide shadow-sabios-glow
                           hover:brightness-105 active:scale-[0.98] transition-all
                           disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
                    {{ t('common.save') }}
                  </button>
                </div>
              </div>
            } @else {
              <div class="bg-white rounded-2xl ring-1 ring-black/5 px-4 py-4
                          text-sabios-muted text-sm text-center">
                {{ t('predictions.noPrediction') }}
              </div>
            }
          </div>
        }

        <!-- Who got it right (post-lock only, league-scoped) -->
        @if (selectedLeagueId) {
          <div class="px-4 mt-6">
            <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mb-2">
              {{ t('predictions.whoGotItRight') }}
            </h2>
            @if (!isLockedYet()) {
              <div class="sabios-card px-4 py-4 text-sabios-muted text-sm text-center flex items-center justify-center gap-2">
                <ion-icon name="lock-closed-outline"></ion-icon>
                {{ t('predictions.lockedHint') }}
              </div>
            } @else if (othersPredictions.length === 0) {
              <app-empty-state
                icon="people-outline"
                [title]="t('predictions.noPredictions')"
                [subtitle]="t('predictions.noPredictionsHint')">
              </app-empty-state>
            } @else {
              <ion-list inset="true" class="sabios-card">
                @for (p of othersPredictions; track p.userId) {
                  <ion-item lines="full" class="reaction-item">
                    <div slot="start">
                      <app-avatar
                        [displayName]="p.displayName"
                        [userId]="p.userId"
                        [size]="36">
                      </app-avatar>
                    </div>
                    <ion-label>
                      <h3 class="font-semibold">{{ p.displayName }}</h3>
                      @if (p.isJoker) {
                        <p class="text-xs text-sabios-accent font-bold uppercase tracking-wider">{{ t('predictions.jokerLabel') }}</p>
                      }
                      @if (tieIcon(p); as icon) {
                        <p class="text-[11px] font-semibold text-sabios-muted flex items-center gap-1 mt-0.5">
                          <span>{{ icon }}</span>
                          <span>{{ teamCodeForId(p.tieWinnerTeamId ?? null) | flag }} {{ teamCodeForId(p.tieWinnerTeamId ?? null) }}</span>
                        </p>
                      }
                      <app-reaction-bar
                        [predictionId]="p.predictionId"
                        [leagueId]="selectedLeagueId!"
                        [matchId]="matchId!"
                        [matchStatus]="match?.status ?? 'scheduled'"
                        [predictionOwnerId]="p.userId"
                        [leagueTier]="selectedLeague?.tier ?? 'free'">
                      </app-reaction-bar>
                    </ion-label>
                    <div slot="end" class="flex items-center gap-2">
                      @if (p.pointsAwarded > 0) {
                        <app-points-pill [value]="p.pointsAwarded" prefix="+"></app-points-pill>
                      }
                      <span class="font-bold text-sabios-primary">
                        {{ p.homeGoals }} - {{ p.awayGoals }}
                      </span>
                      @if (isExactMatch(p)) {
                        <ion-icon name="checkmark-circle" class="text-2xl text-sabios-success"></ion-icon>
                      } @else {
                        <ion-icon name="ellipse-outline" class="text-xl text-sabios-muted"></ion-icon>
                      }
                    </div>
                  </ion-item>
                }
              </ion-list>
            }
          </div>
        }

        <!-- PLATINUM match predictions OR locked teaser -->
        @if (selectedLeagueId) {
          @if (selectedLeague?.tier === 'platinum') {
            <!-- PLATINUM user: collapsible prediction inputs (cards + MVP + goalscorer) -->
            <div class="px-4 mt-6">
              <h2 class="text-[11px] font-extrabold uppercase tracking-[0.18em] mb-2
                         inline-flex items-center gap-2 text-sabios-primary">
                <ion-icon name="trophy" class="text-amber-500 text-base"></ion-icon>
                Predicciones PLATINUM
              </h2>

              <!-- match_cards (collapsible) -->
              <div class="bg-white rounded-2xl ring-1 ring-amber-300/50 shadow-sabios-card mb-3 overflow-hidden">
                <button type="button" (click)="cardsOpen = !cardsOpen"
                  class="w-full flex items-center justify-between gap-2 px-4 py-3 text-left">
                  <span class="text-sm font-bold text-sabios-primary inline-flex items-center">
                    <span aria-hidden="true" class="inline-block w-3.5 h-5 rounded-sm bg-yellow-400 border border-yellow-500 mr-2"></span>
                    Tarjetas del partido
                  </span>
                  <span class="flex items-center gap-2">
                    @if (myCardsPrediction) {
                      <span class="text-xs font-bold text-sabios-accent">{{ cardsRangeLabel(myCardsPrediction.range) }}</span>
                    }
                    <ion-icon name="chevron-down" class="text-sabios-muted transition-transform" [class.rotate-180]="cardsOpen"></ion-icon>
                  </span>
                </button>
                @if (cardsOpen) {
                <div class="px-4 pb-4">
                @if (!isLockedYet()) {
                  <div class="flex gap-2">
                    @for (opt of cardsOptions; track opt.value) {
                      <button
                        type="button"
                        (click)="selectCardsRange(opt.value)"
                        [ngClass]="{'ring-2 ring-sabios-gold': selectedCardsRange === opt.value}"
                        class="flex-1 py-3 rounded-xl bg-sabios-bg text-center
                               text-sm font-bold text-sabios-primary
                               hover:bg-sabios-bg/80 active:scale-95 transition-all">
                        {{ opt.label }}
                      </button>
                    }
                  </div>
                  <p class="mt-2 text-xs text-sabios-muted">Una tarjeta roja cuenta como 2.</p>
                  @if (selectedCardsRange && (!myCardsPrediction || myCardsPrediction.range !== selectedCardsRange)) {
                    <button
                      type="button"
                      (click)="submitCardsPrediction()"
                      class="w-full mt-3 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                             font-extrabold tracking-wide shadow-sabios-glow
                             hover:brightness-105 active:scale-[0.98] transition-all">
                      {{ t('common.save') }}
                    </button>
                  }
                } @else {
                  @if (myCardsPrediction) {
                    <div class="flex items-center gap-2 text-sm">
                      <span class="font-semibold text-sabios-primary">Tu prediccion:</span>
                      <span class="px-2 py-1 rounded-lg bg-sabios-bg font-bold">{{ cardsRangeLabel(myCardsPrediction.range) }}</span>
                      @if (match.totalCards != null) {
                        <span class="text-sabios-muted ml-auto">Resultado: {{ match.totalCards }} tarjetas</span>
                      }
                    </div>
                  } @else {
                    <p class="text-sm text-sabios-muted text-center">No predijiste las tarjetas.</p>
                  }
                  @if (othersCards.length) {
                    <div class="mt-3 pt-3 reveal-sep">
                      <p class="text-[11px] font-bold uppercase tracking-wider text-sabios-muted mb-2">Resto de la liga</p>
                      @for (o of othersCards; track o.userId) {
                        <div class="flex items-center gap-2 py-1.5">
                          <app-avatar [displayName]="o.displayName" [userId]="o.userId" [size]="28"></app-avatar>
                          <span class="text-sm font-semibold text-sabios-primary truncate flex-1">{{ o.displayName }}</span>
                          @if (o.isJoker) {
                            <span class="text-[10px] uppercase font-extrabold text-sabios-accent">&#9733;</span>
                          }
                          <span class="text-sm font-bold text-sabios-primary">{{ o.label }}</span>
                          @if (o.pointsAwarded > 0) {
                            <app-points-pill [value]="o.pointsAwarded" prefix="+"></app-points-pill>
                          }
                        </div>
                      }
                    </div>
                  }
                }
                </div>
                }
              </div>

              <!-- match_mvp (collapsible) -->
              <div class="bg-white rounded-2xl ring-1 ring-amber-300/50 shadow-sabios-card mb-3 overflow-hidden">
                <button type="button" (click)="mvpOpen = !mvpOpen"
                  class="w-full flex items-center justify-between gap-2 px-4 py-3 text-left">
                  <span class="text-sm font-bold text-sabios-primary inline-flex items-center">
                    <span aria-hidden="true" class="mr-2">&#x2B50;</span>
                    MVP del partido
                  </span>
                  <span class="flex items-center gap-2">
                    @if (myMvpPrediction) {
                      <span class="text-xs font-bold text-sabios-accent truncate max-w-[120px]">{{ mvpPlayerName(myMvpPrediction.playerId) }}</span>
                    }
                    <ion-icon name="chevron-down" class="text-sabios-muted transition-transform" [class.rotate-180]="mvpOpen"></ion-icon>
                  </span>
                </button>
                @if (mvpOpen) {
                <div class="px-4 pb-4">
                @if (!isLockedYet()) {
                  <!-- Home team -->
                  @if (homePlayers.length) {
                    <div class="mb-1">
                      <div class="flex items-center gap-2 mb-2 px-1">
                        <span class="text-lg">{{ (match.homeTeam?.code || '') | flag }}</span>
                        <span class="text-xs font-bold text-sabios-muted uppercase tracking-wider">{{ match.homeTeam?.code }}</span>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5">
                        @for (p of homePlayers; track p.id) {
                          <button type="button" (click)="selectedMvpPlayerId = p.id"
                            class="px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition-all
                                   ring-1"
                            [class]="selectedMvpPlayerId === p.id
                              ? 'bg-sabios-gold/20 text-sabios-primary ring-sabios-gold'
                              : 'bg-sabios-bg text-sabios-primary ring-black/5 active:scale-95'">
                            {{ p.name }}
                          </button>
                        }
                      </div>
                    </div>
                  }
                  <!-- Away team -->
                  @if (awayPlayers.length) {
                    <div class="mt-3">
                      <div class="flex items-center gap-2 mb-2 px-1">
                        <span class="text-lg">{{ (match.awayTeam?.code || '') | flag }}</span>
                        <span class="text-xs font-bold text-sabios-muted uppercase tracking-wider">{{ match.awayTeam?.code }}</span>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5">
                        @for (p of awayPlayers; track p.id) {
                          <button type="button" (click)="selectedMvpPlayerId = p.id"
                            class="px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition-all
                                   ring-1"
                            [class]="selectedMvpPlayerId === p.id
                              ? 'bg-sabios-gold/20 text-sabios-primary ring-sabios-gold'
                              : 'bg-sabios-bg text-sabios-primary ring-black/5 active:scale-95'">
                            {{ p.name }}
                          </button>
                        }
                      </div>
                    </div>
                  }
                  @if (selectedMvpPlayerId && (!myMvpPrediction || myMvpPrediction.playerId !== selectedMvpPlayerId)) {
                    <button
                      type="button"
                      (click)="submitMvpPrediction()"
                      class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                             font-extrabold tracking-wide shadow-sabios-glow
                             hover:brightness-105 active:scale-[0.98] transition-all">
                      {{ t('common.save') }}
                    </button>
                  }
                } @else {
                  @if (myMvpPrediction) {
                    <div class="flex items-center gap-2 text-sm">
                      <span class="font-semibold text-sabios-primary">Tu prediccion:</span>
                      <span class="px-2 py-1 rounded-lg bg-sabios-bg font-bold">{{ mvpPlayerName(myMvpPrediction.playerId) }}</span>
                      @if (motmPlayerName) {
                        <span class="text-sabios-muted ml-auto">MVP: {{ motmPlayerName }}</span>
                      }
                    </div>
                  } @else {
                    <p class="text-sm text-sabios-muted text-center">No predijiste el MVP.</p>
                  }
                  @if (othersMvp.length) {
                    <div class="mt-3 pt-3 reveal-sep">
                      <p class="text-[11px] font-bold uppercase tracking-wider text-sabios-muted mb-2">Resto de la liga</p>
                      @for (o of othersMvp; track o.userId) {
                        <div class="flex items-center gap-2 py-1.5">
                          <app-avatar [displayName]="o.displayName" [userId]="o.userId" [size]="28"></app-avatar>
                          <span class="text-sm font-semibold text-sabios-primary truncate flex-1">{{ o.displayName }}</span>
                          @if (o.isJoker) {
                            <span class="text-[10px] uppercase font-extrabold text-sabios-accent">&#9733;</span>
                          }
                          <span class="text-sm font-bold text-sabios-primary truncate max-w-[40%] text-right">{{ o.label }}</span>
                          @if (o.pointsAwarded > 0) {
                            <app-points-pill [value]="o.pointsAwarded" prefix="+"></app-points-pill>
                          }
                        </div>
                      }
                    </div>
                  }
                }
                </div>
                }
              </div>

              <!-- match_scorer (collapsible) -->
              <div class="bg-white rounded-2xl ring-1 ring-amber-300/50 shadow-sabios-card overflow-hidden">
                <button type="button" (click)="scorerOpen = !scorerOpen"
                  class="w-full flex items-center justify-between gap-2 px-4 py-3 text-left">
                  <span class="text-sm font-bold text-sabios-primary inline-flex items-center">
                    <span aria-hidden="true" class="mr-2">&#x26BD;</span>
                    Goleador del partido
                  </span>
                  <span class="flex items-center gap-2">
                    @if (myScorerPrediction) {
                      <span class="text-xs font-bold text-sabios-accent truncate max-w-[120px]">{{ scorerPlayerName(myScorerPrediction.playerId) }}</span>
                    }
                    <ion-icon name="chevron-down" class="text-sabios-muted transition-transform" [class.rotate-180]="scorerOpen"></ion-icon>
                  </span>
                </button>
                @if (scorerOpen) {
                <div class="px-4 pb-4">
                @if (!isLockedYet()) {
                  <p class="text-xs text-sabios-muted mb-3">Elige un jugador: ganas puntos por cada gol que marque (doblete = doble, triplete = triple).</p>
                  <!-- Home team -->
                  @if (homePlayers.length) {
                    <div class="mb-1">
                      <div class="flex items-center gap-2 mb-2 px-1">
                        <span class="text-lg">{{ (match.homeTeam?.code || '') | flag }}</span>
                        <span class="text-xs font-bold text-sabios-muted uppercase tracking-wider">{{ match.homeTeam?.code }}</span>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5">
                        @for (p of homePlayers; track p.id) {
                          <button type="button" (click)="selectedScorerPlayerId = p.id"
                            class="px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition-all
                                   ring-1"
                            [class]="selectedScorerPlayerId === p.id
                              ? 'bg-sabios-gold/20 text-sabios-primary ring-sabios-gold'
                              : 'bg-sabios-bg text-sabios-primary ring-black/5 active:scale-95'">
                            {{ p.name }}
                          </button>
                        }
                      </div>
                    </div>
                  }
                  <!-- Away team -->
                  @if (awayPlayers.length) {
                    <div class="mt-3">
                      <div class="flex items-center gap-2 mb-2 px-1">
                        <span class="text-lg">{{ (match.awayTeam?.code || '') | flag }}</span>
                        <span class="text-xs font-bold text-sabios-muted uppercase tracking-wider">{{ match.awayTeam?.code }}</span>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5">
                        @for (p of awayPlayers; track p.id) {
                          <button type="button" (click)="selectedScorerPlayerId = p.id"
                            class="px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition-all
                                   ring-1"
                            [class]="selectedScorerPlayerId === p.id
                              ? 'bg-sabios-gold/20 text-sabios-primary ring-sabios-gold'
                              : 'bg-sabios-bg text-sabios-primary ring-black/5 active:scale-95'">
                            {{ p.name }}
                          </button>
                        }
                      </div>
                    </div>
                  }
                  @if (selectedScorerPlayerId && (!myScorerPrediction || myScorerPrediction.playerId !== selectedScorerPlayerId)) {
                    <button
                      type="button"
                      (click)="submitScorerPrediction()"
                      class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                             font-extrabold tracking-wide shadow-sabios-glow
                             hover:brightness-105 active:scale-[0.98] transition-all">
                      {{ t('common.save') }}
                    </button>
                  }
                } @else {
                  @if (myScorerPrediction) {
                    <div class="flex items-center gap-2 text-sm flex-wrap">
                      <span class="font-semibold text-sabios-primary">Tu prediccion:</span>
                      <span class="px-2 py-1 rounded-lg bg-sabios-bg font-bold">{{ scorerPlayerName(myScorerPrediction.playerId) }}</span>
                    </div>
                    @if (matchScorerNames().length) {
                      <p class="text-xs text-sabios-muted mt-2">Goleadores: {{ matchScorerNames().join(', ') }}</p>
                    }
                  } @else {
                    <p class="text-sm text-sabios-muted text-center">No predijiste el goleador.</p>
                  }
                  @if (othersScorer.length) {
                    <div class="mt-3 pt-3 reveal-sep">
                      <p class="text-[11px] font-bold uppercase tracking-wider text-sabios-muted mb-2">Resto de la liga</p>
                      @for (o of othersScorer; track o.userId) {
                        <div class="flex items-center gap-2 py-1.5">
                          <app-avatar [displayName]="o.displayName" [userId]="o.userId" [size]="28"></app-avatar>
                          <span class="text-sm font-semibold text-sabios-primary truncate flex-1">{{ o.displayName }}</span>
                          @if (o.isJoker) {
                            <span class="text-[10px] uppercase font-extrabold text-sabios-accent">&#9733;</span>
                          }
                          <span class="text-sm font-bold text-sabios-primary truncate max-w-[40%] text-right">{{ o.label }}</span>
                          @if (o.pointsAwarded > 0) {
                            <app-points-pill [value]="o.pointsAwarded" prefix="+"></app-points-pill>
                          }
                        </div>
                      }
                    </div>
                  }
                }
                </div>
                }
              </div>
            </div>
          } @else {
            <!-- FREE/PRO user: locked PLATINUM teaser -->
            <div class="px-4 mt-6">
              <div class="relative overflow-hidden rounded-2xl
                          bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900
                          ring-1 ring-amber-400/30 shadow-lg">
                <!-- Glass overlay -->
                <div class="absolute inset-0 bg-gradient-to-br from-amber-400/5 to-amber-600/10
                            backdrop-blur-[1px]"></div>
                <div class="relative px-5 py-5">
                  <div class="flex items-center gap-2 mb-4">
                    <span class="text-xl">👑</span>
                    <h3 class="font-display font-extrabold text-white text-base tracking-tight">
                      Predicciones PLATINUM
                    </h3>
                  </div>

                  <div class="space-y-3 mb-5">
                    <div class="flex items-center gap-3 px-3 py-2.5 rounded-xl
                                bg-white/[0.07] backdrop-blur-sm">
                      <span class="w-9 h-9 rounded-lg bg-amber-400/20 flex items-center justify-center text-lg text-amber-400">
                        <ion-icon name="card-outline"></ion-icon>
                      </span>
                      <div>
                        <p class="text-sm font-bold text-white/90">Tarjetas del partido</p>
                        <p class="text-xs text-white/50">Predice las tarjetas del partido</p>
                      </div>
                    </div>
                    <div class="flex items-center gap-3 px-3 py-2.5 rounded-xl
                                bg-white/[0.07] backdrop-blur-sm">
                      <span class="w-9 h-9 rounded-lg bg-amber-400/20 flex items-center justify-center
                                   text-lg" aria-hidden="true">&#x2B50;</span>
                      <div>
                        <p class="text-sm font-bold text-white/90">MVP del partido</p>
                        <p class="text-xs text-white/50">Predice el MVP</p>
                      </div>
                    </div>
                    <div class="flex items-center gap-3 px-3 py-2.5 rounded-xl
                                bg-white/[0.07] backdrop-blur-sm">
                      <span class="w-9 h-9 rounded-lg bg-amber-400/20 flex items-center justify-center
                                   text-lg" aria-hidden="true">&#x26BD;</span>
                      <div>
                        <p class="text-sm font-bold text-white/90">Goleador del partido</p>
                        <p class="text-xs text-white/50">Predice quién marca gol</p>
                      </div>
                    </div>
                    <div class="flex items-center gap-3 px-3 py-2.5 rounded-xl
                                bg-white/[0.07] backdrop-blur-sm">
                      <span class="w-9 h-9 rounded-lg bg-amber-400/20 flex items-center justify-center
                                   text-lg" aria-hidden="true">&#x23F1;&#xFE0F;</span>
                      <div>
                        <p class="text-sm font-bold text-white/90">Prórroga y penaltis</p>
                        <p class="text-xs text-white/50">Prórroga y penaltis — en empates de eliminatoria, predice quién gana en la prórroga (PRO) y, en PLATINUM, si se decide en penaltis y quién los gana.</p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    (click)="navigateToUpgrade()"
                    class="w-full py-3 rounded-xl
                           bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500
                           text-slate-900 font-extrabold tracking-wide text-sm
                           shadow-[0_4px_20px_rgba(244,201,93,0.4)]
                           hover:brightness-110 active:scale-[0.98] transition-all">
                    Desbloquear PLATINUM &rarr;
                  </button>
                </div>
              </div>
            </div>
          }
        }

        <div class="h-24"></div>
      } @else {
        <div class="px-4 pt-8">
          <ion-skeleton-text animated="true" style="width: 100%; height: 220px; border-radius: 16px;"></ion-skeleton-text>
        </div>
      }
    </ion-content>
    <app-footer active="matches"></app-footer>
    </ng-container>
  `,
  styles: [`
    .sabios-league-chip {
      padding: 6px 14px;
      border-radius: 999px;
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.02em;
      background: #ffffff;
      color: #0b1d3a;
      box-shadow: 0 4px 10px rgba(11, 29, 58, 0.08);
      border: 1px solid rgba(11, 29, 58, 0.05);
      transition: all 200ms;
      white-space: nowrap;
    }
    .sabios-league-chip-active {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
    }
    .sabios-score-input {
      width: 56px;
      height: 56px;
      text-align: center;
      font-size: 26px;
      font-weight: 800;
      color: var(--sabios-primary);
      background: var(--sabios-bg, #f5f7fb);
      border: 2px solid transparent;
      border-radius: 12px;
      outline: none;
      transition: border-color 200ms, background 200ms;
      -moz-appearance: textfield;
    }
    .sabios-score-input:focus { border-color: #f4c95d; background: var(--sabios-card, #fff); }
    .sabios-score-input::-webkit-outer-spin-button,
    .sabios-score-input::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
    .reaction-item ion-label { overflow: visible !important; }

    :host-context(.dark) .bg-white {
      background-color: #0e1e34 !important;
      color: #f5f7fb;
    }
    :host-context(.dark) .text-sabios-primary { color: #f5f7fb !important; }
    :host-context(.dark) .text-sabios-muted { color: #7a8aa3 !important; }
    :host-context(.dark) .bg-sabios-bg { background-color: #06121e !important; }
    :host-context(.dark) .ring-black\/5 { --tw-ring-color: rgba(255, 255, 255, 0.1) !important; }
    .reveal-sep { border-top: 1px solid rgba(0, 0, 0, 0.06); }
    :host-context(.dark) .reveal-sep { border-top-color: rgba(255, 255, 255, 0.1); }
    :host-context(.dark) .sabios-league-chip {
      background: #0e1e34;
      color: #f5f7fb;
      border-color: rgba(255, 255, 255, 0.1);
    }
  `],
})
export class MatchDetailPage extends BasePage implements OnInit {
  private readonly matchApi = inject(MatchApi);
  private readonly tournamentApi = inject(TournamentApi);
  private readonly teamStore = inject(TeamStore);
  private readonly playerStore = inject(PlayerStore);
  private readonly leagueApi = inject(LeagueApi);
  private readonly predictionApi = inject(PredictionApi);
  private readonly reactionApi = inject(ReactionApi);
  private readonly authStore = inject(AuthStore);
  private readonly shareService = inject(PredictionShareService);
  private readonly transloco = inject(TranslocoService);
  private readonly flagPipe = new FlagPipe();

  public matchId: string | null = null;
  public match: MatchLike | null = null;
  /** Raw match kept so we can re-enrich once teams arrive (they fetch in parallel). */
  private rawMatch: Match | null = null;

  /** All leagues the user is a member of (pill strip source). */
  public leagues: League[] = [];
  public selectedLeagueId: string | null = null;

  /**
   * True when we arrived already scoped to one league (e.g. from a league's
   * predictions/matches list). In that case the page is locked to that league
   * and the league pill strip is hidden — the user is already "inside" a league.
   */
  public scopedToLeague = false;

  /** User's own match_exact prediction for the currently selected league. */
  public myPrediction:
    | { id: string; homeGoals: number; awayGoals: number; pointsAwarded: number; isJoker: boolean }
    | null = null;

  /** Everyone-else's picks in the selected league (post-lock only). */
  public othersPredictions: MatchPredictionPick[] = [];

  /** Inline-edit state. */
  public editing = false;
  /**
   * True only while a save is in flight. A NEW prediction saves with
   * editing=false (the form shows because there's no prediction yet); place()
   * refreshes the store mid-save and fires recomputeMyPrediction, which would
   * otherwise null the just-picked prórroga/penaltis winner before reconcile
   * persists it. This flag guards that window.
   */
  private saving = false;
  public editHome: number | null = null;
  public editAway: number | null = null;

  /** Knockout-draw extra-time / penalty flow (only when the predicted 90' is a draw). */
  public etWinnerTeamId: string | null = null;
  public etGoesToPenalties = false;
  public penWinnerTeamId: string | null = null;
  /** Points awarded for the saved prórroga/penaltis pick (0 until scored / if wrong). */
  public tieWinnerPoints = 0;

  /** True when the user belongs to at least one PLATINUM league. */
  public hasPlatinumLeague = false;

  /** The currently selected league object (derived from the pill strip). */
  protected get selectedLeague(): League | null {
    return this.leagues.find(l => l.id === this.selectedLeagueId) ?? null;
  }

  /** MOTM player name resolved from the player store. */
  public motmPlayerName: string | null = null;

  /** Players from both teams (for match_mvp selector). */
  public matchPlayers: Player[] = [];
  public homePlayers: Player[] = [];
  public awayPlayers: Player[] = [];

  /** PLATINUM: match_cards prediction state. */
  public readonly cardsOptions: ReadonlyArray<{ value: MatchCardsRange; label: string }> = [
    { value: 'low', label: 'Menos de 3' },
    { value: 'medium', label: 'Entre 3 y 5' },
    { value: 'high', label: 'Mas de 5' },
  ];
  public selectedCardsRange: MatchCardsRange | null = null;
  public myCardsPrediction: MatchCardsPayload | null = null;

  /** PLATINUM: match_mvp prediction state. */
  public selectedMvpPlayerId = '';
  public myMvpPrediction: MatchMvpPayload | null = null;

  /** PLATINUM: match_scorer prediction state. */
  public selectedScorerPlayerId = '';
  public myScorerPrediction: MatchScorerPayload | null = null;

  /**
   * Other league members' PLATINUM per-match picks, revealed once the match
   * kicks off (empty before lock, on non-platinum leagues, or when nobody else
   * predicted). Self is excluded — the owner's pick already shows above.
   */
  public othersCards: RevealPick[] = [];
  public othersMvp: RevealPick[] = [];
  public othersScorer: RevealPick[] = [];

  /**
   * Collapsed/expanded state for the PLATINUM per-match prediction cards.
   * Collapsed by default so the page stays short — each card expands on tap.
   */
  public cardsOpen = false;
  public mvpOpen = false;
  public scorerOpen = false;

  private livePollingId: ReturnType<typeof setInterval> | null = null;
  private visibilityHandler = () => this.onVisibilityChange();

  public ionViewDidEnter(): void {
    this.startLivePolling();
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  public ionViewDidLeave(): void {
    this.stopLivePolling();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    this.stopLivePolling();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }

  private startLivePolling(): void {
    this.stopLivePolling();
    if (!this.matchId) return;
    const id = this.matchId;
    this.livePollingId = setInterval(() => {
      this.matchApi.fetchById(id).catch(() => {});
    }, 30_000);
  }

  private stopLivePolling(): void {
    if (this.livePollingId !== null) {
      clearInterval(this.livePollingId);
      this.livePollingId = null;
    }
  }

  private onVisibilityChange(): void {
    if (document.visibilityState === 'visible' && this.matchId) {
      this.matchApi.fetchById(this.matchId).catch(() => {});
      this.startLivePolling();
    } else {
      this.stopLivePolling();
    }
  }

  public ngOnInit(): void {
    this.matchId = this.paramOrNull('id');
    if (!this.matchId) return;
    const id = this.matchId;

    // Preferred league from the URL (e.g. when arriving from a league row).
    // Its presence also means we're scoped to a single league, so the pill
    // strip is hidden — we're already inside that league.
    const queryLeague = this.route.snapshot.queryParamMap.get('leagueId');
    if (queryLeague) {
      this.selectedLeagueId = queryLeague;
      this.scopedToLeague = true;
    }

    this.subscribe(this.matchApi.byId$(id), (m) => {
      if (m) {
        this.rawMatch = m;
        this.match = this.enrich(m);
        this.resolveMotmPlayer(m.motmPlayerId);
        this.loadMatchPlayers(m);
      }
    });
    // Teams fetch in parallel with the match; if they land after it, re-enrich
    // so team ids/codes populate. Without this the match keeps the id-less
    // '???' fallback and the knockout tie-break block stays hidden.
    this.subscribe(this.teamStore.teams$, () => {
      if (this.rawMatch) {
        this.match = this.enrich(this.rawMatch);
        this.cdr.markForCheck();
      }
    });
    this.subscribe(this.leagueApi.all$(), (ls) => {
      this.leagues = ls;
      this.hasPlatinumLeague = ls.some((l) => l.tier === 'platinum');
      // If the URL didn't pin a league, default to the first one.
      if (!this.selectedLeagueId && ls.length > 0) {
        this.selectedLeagueId = ls[0].id;
        this.reloadLeagueData();
      } else if (this.selectedLeagueId) {
        // Recompute the prediction view in case the user's league list
        // arrived after the pre-existing selection (deep link).
        this.reloadLeagueData();
      }
    });
    this.subscribe(this.predictionApi.all$(), (preds) => {
      // Re-derive my pick when the predictions store updates after a save.
      this.recomputeMyPrediction(preds);
      this.recomputePlatinumPredictions(preds);
    });

    defer(async () => {
      try {
        await Promise.all([
          this.tournamentApi.fetchTeams(),
          this.tournamentApi.fetchPlayers(),
          this.matchApi.fetchById(id),
          this.leagueApi.fetchAll(),
        ]);
      } catch {
        // Silent: the stores will retry on next mount.
      }
    });
  }

  /** Switch scope to a different league chip. */
  public async selectLeague(leagueId: string): Promise<void> {
    if (this.selectedLeagueId === leagueId) return;
    this.selectedLeagueId = leagueId;
    this.editing = false;
    this.othersPredictions = [];
    this.othersCards = [];
    this.othersMvp = [];
    this.othersScorer = [];
    // Re-derive "my prediction" from the current store snapshot for the new
    // league scope. The async `predictions$` subscription only fires when
    // state changes — but the store is keyed by prediction id, so if this
    // league's predictions are already cached (from a prior fetch or an
    // IndexedDB rehydrate) `saveAll` is a no-op and the subscription never
    // re-fires. Without this synchronous recompute the page would show
    // "you haven't predicted" even when the user DID predict in this league.
    const leaguePreds = this.predictionApi.syncByLeague(leagueId);
    this.recomputeMyPrediction(leaguePreds);
    this.recomputePlatinumPredictions(leaguePreds);
    this.reloadLeagueData();
  }

  /** Fetch predictions + match-in-league picks + reactions for the selected league. */
  private reloadLeagueData(): void {
    const leagueId = this.selectedLeagueId;
    const matchId = this.matchId;
    if (!leagueId || !matchId) return;
    defer(async () => {
      try {
        await Promise.all([
          this.predictionApi.fetchForLeague(leagueId),
          this.fetchMatchInLeague(leagueId, matchId),
          this.fetchMatchPlatinumInLeague(leagueId, matchId),
          this.reactionApi.fetchForMatch(leagueId, matchId),
        ]);
      } catch {
        // Silent.
      }
    });
  }

  private async fetchMatchInLeague(leagueId: string, matchId: string): Promise<void> {
    try {
      const result = await this.predictionApi.fetchMatchInLeague(leagueId, matchId);
      // We only render the "Quién acertó" list when locked; before kickoff
      // the response is just the caller's own pick which the predictions
      // store already exposes via the standard fetchForLeague path.
      this.othersPredictions = result.locked ? result.predictions : [];
      this.cdr.markForCheck();
    } catch {
      this.othersPredictions = [];
    }
  }

  /**
   * Fetches the other members' PLATINUM per-match picks (cards / MVP /
   * goalscorer) once the match has kicked off, and splits the flat list into
   * the three per-section arrays. No-op (cleared) for non-platinum leagues or
   * before lock — the backend only reveals others' picks after kickoff.
   */
  private async fetchMatchPlatinumInLeague(leagueId: string, matchId: string): Promise<void> {
    if (this.selectedLeague?.tier !== 'platinum') {
      this.othersCards = [];
      this.othersMvp = [];
      this.othersScorer = [];
      return;
    }
    try {
      const result = await this.predictionApi.fetchMatchPlatinumInLeague(leagueId, matchId);
      if (!result.locked) {
        this.othersCards = [];
        this.othersMvp = [];
        this.othersScorer = [];
        return;
      }
      const myId = this.authStore.syncMe()?.id ?? '';
      const cards: RevealPick[] = [];
      const mvp: RevealPick[] = [];
      const scorer: RevealPick[] = [];
      for (const p of result.predictions) {
        if (p.userId === myId) continue; // self already shown above
        const label = this.revealLabel(p);
        if (!label) continue;
        const row: RevealPick = {
          userId: p.userId,
          displayName: p.displayName,
          label,
          isJoker: p.isJoker,
          pointsAwarded: p.pointsAwarded,
        };
        if (p.type === 'match_cards') cards.push(row);
        else if (p.type === 'match_mvp') mvp.push(row);
        else if (p.type === 'match_scorer') scorer.push(row);
      }
      this.othersCards = cards;
      this.othersMvp = mvp;
      this.othersScorer = scorer;
      this.cdr.markForCheck();
    } catch {
      this.othersCards = [];
      this.othersMvp = [];
      this.othersScorer = [];
    }
  }

  /** Human-readable label for a revealed PLATINUM pick (range or player name). */
  private revealLabel(p: MatchPlatinumPredictionPick): string {
    let payload: unknown;
    try {
      payload = JSON.parse(p.payloadJson);
    } catch {
      return '';
    }
    switch (p.type) {
      case 'match_cards':
        return this.cardsRangeLabel((payload as MatchCardsPayload).range);
      case 'match_mvp':
        return this.mvpPlayerName((payload as MatchMvpPayload).playerId);
      case 'match_scorer':
        return this.scorerPlayerName((payload as MatchScorerPayload).playerId);
      default:
        return '';
    }
  }

  /** Pulls the user's own match_exact pick from the predictions store. */
  private recomputeMyPrediction(predictions: Prediction[]): void {
    const matchId = this.matchId;
    const leagueId = this.selectedLeagueId;
    if (!matchId || !leagueId) {
      this.myPrediction = null;
      return;
    }
    const own = predictions.find((p) =>
      p.leagueId === leagueId
      && p.type === 'match_exact'
      && p.targetId === matchId,
    );
    if (!own) {
      this.myPrediction = null;
      return;
    }
    const payload = parsePayload(own) as MatchExactPayload | null;
    if (!payload) {
      this.myPrediction = null;
      return;
    }
    this.myPrediction = {
      id: own.id,
      homeGoals: payload.homeGoals,
      awayGoals: payload.awayGoals,
      pointsAwarded: own.pointsAwarded,
      isJoker: own.isJoker,
    };

    // Hydrate the knockout-draw add-on so editing pre-selects the saved choice.
    // Skip while editing OR mid-save so we don't clobber the user's in-progress
    // pick (a new prediction saves with editing=false, and place() refreshes the
    // store → this recompute would otherwise null the pick before reconcile runs).
    if (!this.editing && !this.saving) {
      const pen = predictions.find((p) =>
        p.leagueId === leagueId && p.type === 'match_penalty_winner' && p.targetId === matchId);
      const etw = predictions.find((p) =>
        p.leagueId === leagueId && p.type === 'match_extra_time_winner' && p.targetId === matchId);
      if (pen) {
        const pp = parsePayload(pen) as MatchPenaltyWinnerPayload | null;
        this.etGoesToPenalties = true;
        this.penWinnerTeamId = pp?.teamId ?? null;
        this.etWinnerTeamId = null;
        this.tieWinnerPoints = pen.pointsAwarded ?? 0;
      } else if (etw) {
        const ep = parsePayload(etw) as MatchExtraTimeWinnerPayload | null;
        this.etWinnerTeamId = ep?.teamId ?? null;
        this.etGoesToPenalties = false;
        this.penWinnerTeamId = null;
        this.tieWinnerPoints = etw.pointsAwarded ?? 0;
      } else {
        this.etWinnerTeamId = null;
        this.etGoesToPenalties = false;
        this.penWinnerTeamId = null;
        this.tieWinnerPoints = 0;
      }
    }
  }

  protected get myHomeGoals(): number {
    return this.myPrediction?.homeGoals ?? 0;
  }

  protected get myAwayGoals(): number {
    return this.myPrediction?.awayGoals ?? 0;
  }

  protected readonly isPro = isPro;

  protected async jokerUpsell(): Promise<void> {
    const leagueId = this.selectedLeagueId ?? this.leagues[0]?.id;
    if (!leagueId) return;
    await this.alert.show({
      header: 'Joker ×2',
      message: 'Duplica los puntos de una predicción por jornada. Disponible con Liga PRO o PLATINUM.',
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        { text: 'Ver planes', handler: () => { void this.router.navigate(['/leagues', leagueId, 'upgrade']); } },
      ],
    });
  }

  protected async toggleJoker(): Promise<void> {
    if (!this.selectedLeagueId || !this.myPrediction) return;
    try {
      await this.predictionApi.joker(this.selectedLeagueId, this.myPrediction.id);
      // Store refreshes automatically via fetchForLeague inside joker()
    } catch (err) {
      await this.alert.show({ header: 'Joker', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected startEdit(): void {
    if (!this.myPrediction) return;
    this.editing = true;
    this.editHome = this.myPrediction.homeGoals;
    this.editAway = this.myPrediction.awayGoals;
  }

  protected cancelEdit(): void {
    this.editing = false;
    this.editHome = null;
    this.editAway = null;
  }

  protected isReadyToSubmit(): boolean {
    const scoreOk = this.editHome !== null && this.editAway !== null
        && Number(this.editHome) >= 0 && Number(this.editAway) >= 0;
    return scoreOk && !this.tieBreakRequiredButMissing();
  }

  /**
   * A knockout draw in a PRO/PLATINUM league must carry a prórroga/penaltis
   * winner before it can be saved — a tie has to resolve. FREE leagues have no
   * picker, so the draw alone is enough. Mirrors the picker's visibility
   * condition (incl. team ids) so the Save button is never disabled when the
   * picker can't render.
   */
  protected tieBreakRequiredButMissing(): boolean {
    const tier = this.selectedLeague?.tier;
    if (tier !== 'pro' && tier !== 'platinum') return false;
    if (!this.isKnockoutMatch() || !this.isDrawEdit()) return false;
    if (!this.homeTeamId() || !this.awayTeamId()) return false;
    return !this.tieBreakComplete();
  }

  /** True once the knockout tie-break pick is complete for the current mode. */
  protected tieBreakComplete(): boolean {
    return this.etGoesToPenalties ? !!this.penWinnerTeamId : !!this.etWinnerTeamId;
  }

  /** Localised round label for the banner (e.g. "Octavos", "Dieciseisavos"). */
  protected stageLabel(stage?: string): string {
    const key: Record<string, string> = {
      round_of_32: 'matches.roundOf32',
      round_of_16: 'matches.roundOf16',
      quarter:     'matches.quarterFinals',
      semi:        'matches.semiFinals',
      final:       'matches.final',
    };
    return this.transloco.translate(key[stage ?? ''] ?? 'match.groupStage');
  }

  /** True for a knockout-stage fixture (R32 / R16 / QF / SF / Final). */
  protected isKnockoutMatch(): boolean {
    const s = this.match?.stage;
    return s === 'round_of_32' || s === 'round_of_16' || s === 'quarter' || s === 'semi' || s === 'final';
  }

  protected homeTeamId(): string { return this.match?.homeTeam?.id ?? ''; }
  protected awayTeamId(): string { return this.match?.awayTeam?.id ?? ''; }

  /** Team code for a home/away team id (for displaying the saved prórroga/penaltis pick). */
  protected teamCodeForId(teamId: string | null): string {
    if (!teamId) return '';
    if (this.match?.homeTeam?.id === teamId) return this.match?.homeTeam?.code ?? '';
    if (this.match?.awayTeam?.id === teamId) return this.match?.awayTeam?.code ?? '';
    return '';
  }

  /**
   * Localized team name for a home/away team id (used in the highlighted
   * own-pick card and the share image). Resolves the country name in the
   * user's language via `grupos.teams.<code>`, falling back to the English
   * name the API provides when a code isn't mapped.
   */
  protected teamNameForId(teamId: string | null): string {
    if (!teamId) return '';
    const code = this.teamCodeForId(teamId);
    if (code) {
      const key = `grupos.teams.${code.toLowerCase()}`;
      const localized = this.transloco.translate(key);
      if (localized && localized !== key) return localized;
    }
    if (this.match?.homeTeam?.id === teamId) return this.match?.homeTeam?.name ?? '';
    if (this.match?.awayTeam?.id === teamId) return this.match?.awayTeam?.name ?? '';
    return '';
  }

  /** The team the current user backed for the tie-break (penalty winner takes priority). */
  protected myTieWinnerId(): string | null {
    return this.etGoesToPenalties ? this.penWinnerTeamId : this.etWinnerTeamId;
  }

  /** Emoji for another member's tie-break pick, or null when they made none. */
  protected tieIcon(p: MatchPredictionPick): string | null {
    if (p.tieKind === 'penalty') return '🥅';
    if (p.tieKind === 'extra_time') return '⏱️';
    return null;
  }

  /** Tie-break fields for the share card — only on a knockout draw with a pick. */
  private shareTiePart(): Partial<ShareCardData> {
    if (!this.isKnockoutMatch() || this.myHomeGoals !== this.myAwayGoals) return {};
    const wid = this.myTieWinnerId();
    if (!wid) return {};
    return {
      tieKind: this.etGoesToPenalties ? 'penalty' : 'extra_time',
      tieWinnerFlag: this.flagPipe.transform(this.teamCodeForId(wid)),
      tieWinnerName: this.teamNameForId(wid) || this.teamCodeForId(wid),
    };
  }

  /** True when the score being edited is a (filled) draw. */
  protected isDrawEdit(): boolean {
    return this.editHome !== null && this.editAway !== null
        && Number(this.editHome) === Number(this.editAway);
  }

  protected pickExtraTimeWinner(teamId: string): void {
    this.etWinnerTeamId = teamId;
    this.etGoesToPenalties = false;
    this.penWinnerTeamId = null;
    this.cdr.markForCheck();
  }

  protected pickPenalties(): void {
    this.etGoesToPenalties = true;
    this.etWinnerTeamId = null;
    this.cdr.markForCheck();
  }

  protected pickPenaltyWinner(teamId: string): void {
    this.penWinnerTeamId = teamId;
    this.cdr.markForCheck();
  }

  /** Tailwind classes for a knockout team-pick button (selected vs not). */
  protected propBtnClass(selected: boolean): string {
    return selected
      ? 'flex flex-col items-center gap-1 py-3 rounded-xl ring-2 ring-sabios-gold bg-sabios-gold/20 active:scale-[0.98] transition-all'
      : 'flex flex-col items-center gap-1 py-3 rounded-xl ring-1 ring-black/5 bg-white active:scale-[0.98] transition-all';
  }

  /**
   * Reconcile the knockout-draw add-on after the 90' score is saved. Persists the
   * chosen add-on (penalty winner for PLATINUM "penaltis", else extra-time winner
   * for PRO+) and DELETES the other one — so a stale prórroga/penaltis pick can
   * never score once the score is no longer a draw or the choice changes. For a
   * non-draw / non-knockout / FREE / nothing-picked case both add-ons are dropped.
   */
  private async reconcileKnockoutDrawPrediction(): Promise<void> {
    const leagueId = this.selectedLeagueId;
    const matchId = this.matchId;
    if (!leagueId || !matchId) return;
    const tier = this.selectedLeague?.tier;
    const drawKnockout = this.isKnockoutMatch() && this.isDrawEdit();
    const wantPen = drawKnockout && tier === 'platinum' && this.etGoesToPenalties && !!this.penWinnerTeamId;
    const wantEtw = drawKnockout && (tier === 'pro' || tier === 'platinum')
      && !this.etGoesToPenalties && !!this.etWinnerTeamId;

    if (wantPen) {
      await this.predictionApi.place({
        id: uuid(), leagueId, type: 'match_penalty_winner', targetId: matchId,
        payloadJson: serializePayload({ matchId, teamId: this.penWinnerTeamId! }, 'match_penalty_winner'),
        isJoker: false,
      });
      await this.predictionApi.remove(leagueId, 'match_extra_time_winner', matchId);
    } else if (wantEtw) {
      await this.predictionApi.place({
        id: uuid(), leagueId, type: 'match_extra_time_winner', targetId: matchId,
        payloadJson: serializePayload({ matchId, teamId: this.etWinnerTeamId! }, 'match_extra_time_winner'),
        isJoker: false,
      });
      await this.predictionApi.remove(leagueId, 'match_penalty_winner', matchId);
    } else {
      // Not a draw (or FREE / nothing picked) → drop both add-ons so neither scores.
      await this.predictionApi.remove(leagueId, 'match_extra_time_winner', matchId);
      await this.predictionApi.remove(leagueId, 'match_penalty_winner', matchId);
    }
  }

  protected async submitPrediction(): Promise<void> {
    if (!this.selectedLeagueId || !this.matchId) return;
    if (!this.isReadyToSubmit()) {
      await this.toast.show('Introduce el marcador', 'info');
      return;
    }
    const home = Number(this.editHome);
    const away = Number(this.editAway);
    this.saving = true;
    try {
      const command: PlacePrediction = {
        id: this.myPrediction?.id ?? uuid(),
        leagueId: this.selectedLeagueId,
        type: 'match_exact',
        targetId: this.matchId,
        payloadJson: serializePayload(
          { matchId: this.matchId, homeGoals: home, awayGoals: away },
          'match_exact',
        ),
        isJoker: this.myPrediction?.isJoker ?? false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      // Reconcile the extra-time / penalty add-on (place the chosen one, delete
      // any stale one) before clearing edit state.
      await this.reconcileKnockoutDrawPrediction();
      await this.toast.show('Predicción guardada', 'success');
      // Close the editor immediately (don't wait for the async store refresh to
      // recompute myPrediction) — optimistically reflect the just-saved pick.
      this.myPrediction = {
        id: command.id,
        homeGoals: home,
        awayGoals: away,
        pointsAwarded: this.myPrediction?.pointsAwarded ?? 0,
        isJoker: command.isJoker ?? false,
      };
      this.editing = false;
      this.editHome = null;
      this.editAway = null;
      this.cdr.markForCheck();
      // fetchForLeague inside `place` already refreshed the store, so
      // recomputeMyPrediction will fire via the subscription.
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.saving = false;
    }
  }

  /**
   * Renders the user's prediction as a branded PNG and opens the native/web
   * share sheet. The card adapts: pre-kickoff it's a "beat my score" challenge,
   * post-match it shows the real result + points earned. Every image carries
   * sabiosporra.com + #SabiosPorra so a share is free advertising.
   */
  protected async sharePrediction(): Promise<void> {
    if (!this.match || !this.myPrediction) return;
    try {
      await this.shareService.sharePrediction({
        homeCode: this.match.homeTeam?.code ?? '???',
        awayCode: this.match.awayTeam?.code ?? '???',
        homeFlag: this.flagPipe.transform(this.match.homeTeam?.code ?? ''),
        awayFlag: this.flagPipe.transform(this.match.awayTeam?.code ?? ''),
        myHome: this.myPrediction.homeGoals,
        myAway: this.myPrediction.awayGoals,
        stage: this.match.stage,
        status: this.match.status ?? 'scheduled',
        realHome: this.match.homeGoals,
        realAway: this.match.awayGoals,
        pointsAwarded: this.myPrediction.pointsAwarded,
        mvpName: this.myMvpPrediction ? this.mvpPlayerName(this.myMvpPrediction.playerId) : undefined,
        scorerName: this.myScorerPrediction ? this.scorerPlayerName(this.myScorerPrediction.playerId) : undefined,
        ...this.shareTiePart(),
      });
    } catch (err) {
      if (err instanceof ShareFallbackError) {
        await this.toast.show(this.transloco.translate('share.fallbackToast'), 'info');
        return;
      }
      await this.alert.show({ header: this.transloco.translate('share.button'), message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected isExactMatch(p: MatchPredictionPick): boolean {
    if (!this.match) return false;
    const h = this.match.homeGoals;
    const a = this.match.awayGoals;
    if (h === null || h === undefined || a === null || a === undefined) return false;
    return p.homeGoals === h && p.awayGoals === a;
  }

  private enrich(m: Match): MatchLike {
    const home = this.teamStore.syncById(m.homeTeamId);
    const away = this.teamStore.syncById(m.awayTeamId);
    return {
      id: m.id,
      matchday: m.matchday,
      stage: m.stage,
      // Keep the team id from the match itself even when the team store hasn't
      // loaded yet — the knockout tie-break block is gated on home/away team
      // ids, so dropping them here hides it on cold loads (deep links / push).
      homeTeam: home ? { id: home.id, code: home.code, name: home.name, crestUrl: home.crestUrl } : { id: m.homeTeamId, code: '???' },
      awayTeam: away ? { id: away.id, code: away.code, name: away.name, crestUrl: away.crestUrl } : { id: m.awayTeamId, code: '???' },
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      kickoffAt: m.kickoffAt,
      status: m.status,
      totalCards: m.totalCards,
      motmPlayerId: m.motmPlayerId,
      scorerPlayerIds: m.scorerPlayerIds,
    };
  }

  protected isFinishedOrLive(): boolean {
    return this.match?.status === 'finished' || this.match?.status === 'live';
  }

  protected isLockedYet(): boolean {
    if (!this.match?.kickoffAt) return false;
    return serverTime(this.match.kickoffAt) <= Date.now();
  }

  protected kickoffLabel(): string {
    return this.match?.kickoffAt ? formatKickoff(this.match.kickoffAt, { long: true }) : '';
  }

  // ---- MOTM player resolution ------------------------------------------------

  private resolveMotmPlayer(playerId: string | undefined): void {
    if (!playerId) {
      this.motmPlayerName = null;
      return;
    }
    const player = this.playerStore.syncById(playerId);
    this.motmPlayerName = player?.name ?? null;
  }

  /** Load players from both teams for the match_mvp selector. */
  private loadMatchPlayers(m: Match): void {
    this.homePlayers = this.playerStore.syncByTeam(m.homeTeamId).sort((a, b) => a.name.localeCompare(b.name));
    this.awayPlayers = this.playerStore.syncByTeam(m.awayTeamId).sort((a, b) => a.name.localeCompare(b.name));
    this.matchPlayers = [...this.homePlayers, ...this.awayPlayers];
  }

  // ---- PLATINUM prediction helpers -------------------------------------------

  /** Recomputes match_cards + match_mvp predictions from the store. */
  private recomputePlatinumPredictions(predictions: Prediction[]): void {
    const matchId = this.matchId;
    const leagueId = this.selectedLeagueId;
    if (!matchId || !leagueId) {
      this.myCardsPrediction = null;
      this.myMvpPrediction = null;
      return;
    }

    const cardsPred = predictions.find((p) =>
      p.leagueId === leagueId && p.type === 'match_cards' && p.targetId === matchId,
    );
    if (cardsPred) {
      const payload = parsePayload(cardsPred) as MatchCardsPayload | null;
      this.myCardsPrediction = payload;
      if (payload) this.selectedCardsRange = payload.range;
    } else {
      this.myCardsPrediction = null;
    }

    const mvpPred = predictions.find((p) =>
      p.leagueId === leagueId && p.type === 'match_mvp' && p.targetId === matchId,
    );
    if (mvpPred) {
      const payload = parsePayload(mvpPred) as MatchMvpPayload | null;
      this.myMvpPrediction = payload;
      if (payload) this.selectedMvpPlayerId = payload.playerId;
    } else {
      this.myMvpPrediction = null;
    }

    const scorerPred = predictions.find((p) =>
      p.leagueId === leagueId && p.type === 'match_scorer' && p.targetId === matchId,
    );
    if (scorerPred) {
      const payload = parsePayload(scorerPred) as MatchScorerPayload | null;
      this.myScorerPrediction = payload;
      if (payload) this.selectedScorerPlayerId = payload.playerId;
    } else {
      this.myScorerPrediction = null;
    }
  }

  protected cardsRangeLabel(range: MatchCardsRange): string {
    switch (range) {
      case 'low': return 'Menos de 3';
      case 'medium': return 'Entre 3 y 5';
      case 'high': return 'Mas de 5';
    }
  }

  protected selectCardsRange(range: MatchCardsRange): void {
    this.selectedCardsRange = range;
    // If prediction already saved with this range, no action needed.
    if (this.myCardsPrediction?.range === range) return;
  }

  protected async submitCardsPrediction(): Promise<void> {
    if (!this.selectedLeagueId || !this.matchId || !this.selectedCardsRange) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.selectedLeagueId,
        type: 'match_cards',
        targetId: this.matchId,
        payloadJson: serializePayload(
          { matchId: this.matchId, range: this.selectedCardsRange } as MatchCardsPayload,
          'match_cards',
        ),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Prediccion guardada', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async submitMvpPrediction(): Promise<void> {
    if (!this.selectedLeagueId || !this.matchId || !this.selectedMvpPlayerId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.selectedLeagueId,
        type: 'match_mvp',
        targetId: this.matchId,
        payloadJson: serializePayload(
          { matchId: this.matchId, playerId: this.selectedMvpPlayerId } as MatchMvpPayload,
          'match_mvp',
        ),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Prediccion guardada', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected mvpPlayerName(playerId: string): string {
    const player = this.playerStore.syncById(playerId);
    return player?.name ?? 'Jugador desconocido';
  }

  protected async submitScorerPrediction(): Promise<void> {
    if (!this.selectedLeagueId || !this.matchId || !this.selectedScorerPlayerId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.selectedLeagueId,
        type: 'match_scorer',
        targetId: this.matchId,
        payloadJson: serializePayload(
          { matchId: this.matchId, playerId: this.selectedScorerPlayerId } as MatchScorerPayload,
          'match_scorer',
        ),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      await this.toast.show('Prediccion guardada', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected scorerPlayerName(playerId: string): string {
    const player = this.playerStore.syncById(playerId);
    return player?.name ?? 'Jugador desconocido';
  }

  /** Names of the match's actual goalscorers (admin-resolved), for display. */
  protected matchScorerNames(): string[] {
    const ids = this.match?.scorerPlayerIds ?? [];
    return ids.map((id) => this.playerStore.syncById(id)?.name ?? '—');
  }

  protected playerTeamCode(player: Player): string {
    const team = this.teamStore.syncById(player.teamId);
    return team?.code ?? '';
  }

  protected async navigateToUpgrade(): Promise<void> {
    const leagueId = this.selectedLeagueId ?? this.leagues[0]?.id;
    if (!leagueId) return;
    await this.router.navigate(['/leagues', leagueId, 'upgrade']);
  }
}
