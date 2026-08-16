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
import { CoinBalanceChipComponent } from '@app/ui/shared/components/coin-balance-chip.component';
import { AnimateInDirective } from '@app/ui/shared/directives/animate-in.directive';
import { coinFly } from '@domain/function/animation.helper';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';
import { ReactionApi } from '@domain/service/api/reaction.api';
import { defer } from '@domain/function/promise.helper';
import { defaultError, isHttpBusErrorResponse, isNetworkError } from '@domain/function/bus.helper';
import { uuid } from '@domain/function/uuid.helper';
import { serverTime, formatKickoff } from '@domain/function/date.helper';
import { MatchApi } from '@domain/service/api/match.api';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { PredictionApi } from '@domain/service/api/prediction.api';
import { TeamStore } from '@domain/store/team.store';
import { PlayerStore } from '@domain/store/player.store';
import { Match } from '@domain/model/match.model';
import { League, isPro, coinsEnabled, competitionOf, isWorldCup } from '@domain/model/league.model';
import { Player } from '@domain/model/player.model';
import { matchdayLocked } from '@domain/function/lock.helper';
import { matchContextLabel } from '@domain/function/match-label.helper';
import { groupByPosition, positionBucketLabelKey, PositionGroup, PositionBucket } from '@domain/function/player-position';
import { ApiClient } from '@domain/service/network/api.client';
import {
  Prediction, MatchExactPayload, MatchMvpPayload, MatchCardsPayload, MatchScorerPayload, MatchAssisterPayload,
  MatchExtraTimeWinnerPayload, MatchPenaltyWinnerPayload,
  MatchPredictionPick, MatchPlatinumPredictionPick, MatchCardsRange,
  parsePayload, serializePayload,
} from '@domain/model/prediction.model';
import { AuthStore } from '@domain/store/auth/auth.store';
import { PlacePrediction } from '@domain/command/prediction.command';
import { PowerUpApi } from '@domain/service/api/powerup.api';
import { PowerUpStore } from '@domain/store/powerup.store';
import { WalletStore } from '@domain/store/wallet.store';
import { POWER_UP_COST, PowerUpType } from '@domain/model/powerup.model';
import { PredictionShareService, ShareFallbackError, ShareCardData } from '@domain/service/share/prediction-share.service';
import { HapticsService } from '@domain/service/haptics/haptics.service';
import { AdSuppressionService } from '@domain/service/ads/ad-suppression.service';
import { InterstitialAdService } from '@domain/service/ads/interstitial-ad.service';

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
  competitionCode?: string;
  homeTeam?: TeamLike;
  awayTeam?: TeamLike;
  homeGoals?: number | null;
  awayGoals?: number | null;
  kickoffAt?: string;
  status?: MatchStatus;
  totalCards?: number;
  motmPlayerId?: string;
  scorerPlayerIds?: string[];
  assisterPlayerIds?: string[];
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
    ReactionBarComponent, CoinBalanceChipComponent,
    AnimateInDirective,
    TranslocoModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header backHref="/home/matches" [transparent]="true">
      <div trailing class="flex items-center gap-2">
        @if (myPrediction && selectedLeagueId) {
          <ion-button (click)="sharePrediction()" [attr.aria-label]="t('share.button')">
            <ion-icon slot="icon-only" name="share-social-outline"></ion-icon>
          </ion-button>
        }
        <!-- SabiCoins balance (tap → Tienda) -->
        <button
          type="button"
          (click)="goToTienda()"
          [attr.aria-label]="t('home.tabs.tienda')"
          class="active:scale-95 transition-transform">
          <app-coin-balance-chip></app-coin-balance-chip>
        </button>
      </div>
    </app-sabios-header>
    <ion-content [fullscreen]="true">
      @if (match) {
        <div class="relative overflow-hidden px-4 pb-8 text-white text-center sabios-banner"
             style="padding-top: calc(env(safe-area-inset-top) + 4.25rem);">
          <!-- Atmósfera: glow dorado suave + rejilla sutil (estático, sin coste GPU en scroll) -->
          <div class="absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-56 rounded-full bg-sabios-accent/15 blur-[40px] pointer-events-none"></div>
          <div class="absolute inset-0 pointer-events-none opacity-[0.05]"
               style="background-image:
                 linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px),
                 linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px);
                 background-size: 26px 26px;"></div>

          <p class="relative sb-overline !text-white/70">{{ bannerContextLabel() }}</p>

          <div class="relative flex items-center justify-around mt-4 gap-3">
            <div class="flex-1 flex flex-col items-center gap-2">
              @if (match.homeTeam?.crestUrl) {
                <div class="w-20 h-20 rounded-2xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center">
                  <img [src]="match.homeTeam!.crestUrl!" alt="" class="w-14 h-14 object-contain" />
                </div>
              } @else {
                <span class="text-6xl leading-none">{{ (match.homeTeam?.code || '') | flag }}</span>
              }
              <div class="font-display font-bold tracking-wide">{{ match.homeTeam?.code }}</div>
            </div>

            <div class="sb-display leading-none">
              @if (isFinishedOrLive()) {
                <span class="text-6xl font-black tracking-tight">{{ match.homeGoals ?? 0 }}<span class="text-white/40 mx-1.5">:</span>{{ match.awayGoals ?? 0 }}</span>
              } @else {
                <span class="text-3xl font-black text-white/60 tracking-widest uppercase">{{ t('match.vs') }}</span>
              }
            </div>

            <div class="flex-1 flex flex-col items-center gap-2">
              @if (match.awayTeam?.crestUrl) {
                <div class="w-20 h-20 rounded-2xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center">
                  <img [src]="match.awayTeam!.crestUrl!" alt="" class="w-14 h-14 object-contain" />
                </div>
              } @else {
                <span class="text-6xl leading-none">{{ (match.awayTeam?.code || '') | flag }}</span>
              }
              <div class="font-display font-bold tracking-wide">{{ match.awayTeam?.code }}</div>
            </div>
          </div>

          <div class="relative mt-4 text-sm opacity-90">
            @if (match.status === 'live') {
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sabios-danger font-semibold uppercase tracking-wider text-xs">
                <span class="w-1.5 h-1.5 rounded-full bg-white animate-live-pulse"></span>
                {{ t('match.live') }}
              </span>
            } @else if (match.status === 'finished') {
              <span class="px-2.5 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-wider">{{ t('match.finished') }}</span>
            } @else {
              <span class="font-semibold">{{ kickoffLabel() }}</span>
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
              <div class="flex gap-2 overflow-x-auto pt-1.5 pb-2.5 px-2 no-scrollbar">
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
                <span>{{ t('predictions.editDeadline', { when: lockDeadlineLabel() }) }}</span>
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
                  @if (coinsOn() && !isLockedYet()) {
                    @if (myPredictorRow?.shielded) {
                      <span
                        appAnimateIn variant="pop"
                        [title]="t('powerups.shield.active')"
                        class="h-10 px-3 inline-flex items-center gap-1 rounded-full
                               bg-sabios-success/15 text-sabios-success ring-1 ring-sabios-success/30
                               text-xs font-extrabold">
                        🛡️ {{ t('powerups.shield.activeShort') }}
                      </span>
                    } @else {
                      <button
                        type="button"
                        (click)="shieldMyPick($event)"
                        [attr.aria-label]="t('powerups.shield.protect')"
                        class="h-10 px-3 inline-flex items-center gap-1 rounded-full
                               bg-sabios-bg text-sabios-primary ring-1 ring-black/5
                               text-xs font-extrabold active:scale-95 transition-all">
                        🛡️ <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.shield }}
                      </button>
                    }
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
            } @else if (editing || (!myPrediction && !isLockedYet()) || placingExact) {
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
                  @if (placingExact) {
                    <!-- Repesca: pay coins to place this forgotten pick into the locked jornada. -->
                    <button
                      type="button"
                      (click)="paidPlaceExact()"
                      class="flex-1 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                             font-extrabold tracking-wide shadow-sabios-glow
                             hover:brightness-105 active:scale-[0.98] transition-all">
                      {{ t('powerups.paidPlace.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                    </button>
                  } @else {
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
                  }
                </div>
              </div>
            } @else if (canPaidPlace('match_exact')) {
              <!-- Repesca CTA: you forgot this pick and the jornada is locked, but
                   the match hasn't kicked off — pay coins to place it now. -->
              <button
                type="button"
                (click)="startPaidPlace('match_exact')"
                class="w-full bg-white rounded-2xl ring-1 ring-sabios-accent/40 px-4 py-4
                       text-sm font-extrabold text-sabios-primary
                       active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2">
                {{ t('powerups.paidPlace.offerExact') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
              </button>
            } @else {
              <div class="bg-white rounded-2xl ring-1 ring-black/5 px-4 py-4
                          text-sabios-muted text-sm text-center">
                {{ t('predictions.noPrediction') }}
              </div>
            }
          </div>
        }

        <!-- Pre-match "Quién pronosticó" panel (coins-enabled leagues only):
             the roster of who predicted, sabotageable before this match starts. -->
        @if (selectedLeagueId && showPredictorsPanel()) {
          <div class="px-4 mt-6">
            <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mb-1">
              {{ t('match.predictors.title') }}
            </h2>
            <p class="text-xs text-sabios-muted mb-2">{{ t('match.predictors.subtitle') }}</p>
            @if (predictors.length === 0) {
              <div class="sabios-card px-4 py-4 text-sabios-muted text-sm text-center">
                {{ t('match.predictors.empty') }}
              </div>
            } @else {
              <ion-list inset="true" class="sabios-card">
                @for (p of predictors; track p.userId) {
                  <ion-item lines="full" class="reaction-item">
                    <div slot="start">
                      <app-avatar
                        [displayName]="p.displayName"
                        [userId]="p.userId"
                        [size]="36">
                      </app-avatar>
                    </div>
                    <ion-label>
                      <h3 class="font-semibold flex items-center gap-1.5">
                        {{ p.displayName }}
                        @if (p.spiedByMe && p.homeGoals !== null && p.awayGoals !== null) {
                          <span appAnimateIn variant="pop"
                                class="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full
                                       text-[11px] font-extrabold
                                       bg-sabios-primary/10 text-sabios-primary ring-1 ring-sabios-primary/20"
                                [title]="t('powerups.spy.revealedBadge')">
                            🔍 {{ p.homeGoals }}–{{ p.awayGoals }}
                          </span>
                        }
                      </h3>
                      @if (p.sabotagedByMe) {
                        <!-- You already changed this rival's pick — show it so you
                             don't pay to do it again. The victim stays unaware
                             (surprise revealed at kickoff). -->
                        <span class="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full
                                     text-[11px] font-extrabold uppercase tracking-wider
                                     bg-sabios-accent/15 text-sabios-accent ring-1 ring-sabios-accent/30"
                              [title]="t('powerups.sabotage.alreadyByYou')">
                          ✅ {{ t('powerups.sabotage.alreadyByYouShort') }}
                        </span>
                      } @else if (p.shielded) {
                        <!-- Shield deters sabotage: a protected rival can't be
                             changed, so show a static badge instead of the CTA. -->
                        <span class="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full
                                     text-[11px] font-extrabold uppercase tracking-wider
                                     bg-sabios-success/15 text-sabios-success ring-1 ring-sabios-success/30"
                              [title]="t('powerups.shield.active')">
                          🛡️ {{ t('powerups.shield.activeShort') }}
                        </span>
                      } @else {
                        <button type="button" (click)="openSabotageModal(p)"
                          class="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full
                                 text-[11px] font-extrabold uppercase tracking-wider
                                 bg-sabios-danger/10 text-sabios-danger ring-1 ring-sabios-danger/30
                                 active:scale-95 transition-all">
                          {{ t('powerups.sabotage.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="12" height="12" class="inline-block align-text-bottom" style="width:12px;height:12px;" />{{ POWER_UP_COST.sabotage }}
                        </button>
                      }
                      <!-- Spy: reveal this rival's pick (independent of sabotage/shield). -->
                      @if (!p.spiedByMe) {
                        <button type="button" (click)="spyRival(p, $event)"
                          class="mt-1 ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full
                                 text-[11px] font-extrabold uppercase tracking-wider
                                 bg-sabios-primary/10 text-sabios-primary ring-1 ring-sabios-primary/20
                                 active:scale-95 transition-all">
                          🔍 {{ t('powerups.spy.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="12" height="12" class="inline-block align-text-bottom" style="width:12px;height:12px;" />{{ POWER_UP_COST.spy }}
                        </button>
                      }
                    </ion-label>
                  </ion-item>
                }
              </ion-list>
            }
          </div>
        }

        <!-- Who got it right (league-scoped). Hidden only while the pre-match
             "Quién pronosticó" panel is showing (coins-enabled, pre-kickoff);
             otherwise shows the locked hint pre-reveal then the reveal list. -->
        @if (selectedLeagueId && !showPredictorsPanel()) {
          <div class="px-4 mt-6">
            <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mb-2">
              {{ t('predictions.whoGotItRight') }}
            </h2>
            @if (!revealed) {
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
                      <h3 class="font-semibold flex items-center gap-1.5">
                        {{ p.displayName }}
                        @if (p.shielded) {
                          <span appAnimateIn variant="pop" class="text-sm" title="Protegido">🛡️</span>
                        }
                      </h3>
                      @if (p.isJoker) {
                        <p class="text-xs text-sabios-accent font-bold uppercase tracking-wider">{{ t('predictions.jokerLabel') }}</p>
                      }
                      @if (p.sabotagedByDisplayName) {
                        <p appAnimateIn variant="slide" class="text-xs text-sabios-danger font-bold">{{ t('powerups.attribution', { name: p.sabotagedByDisplayName }) }}</p>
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
                      @if ((p.pointsAwarded ?? 0) > 0) {
                        <app-points-pill [value]="p.pointsAwarded ?? 0" prefix="+"></app-points-pill>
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
                <!-- Compact actions (collapsed): keep doble-o-nada / repesca
                     reachable without re-opening the picker. Conditions mirror
                     the open body. -->
                @if (!cardsOpen) {
                  @if (coinsOn() && doubleWindowOpen() && myCardsPrediction
                       && (!selectedCardsRange || myCardsPrediction.range === selectedCardsRange)) {
                    <div class="px-4 pb-3">
                      @if (hasDoubledProp('match_cards')) {
                        <p class="text-center text-[11px] font-extrabold uppercase tracking-wider text-sabios-accent">⚡ {{ t('powerups.doubleOrNothing.activeShort') }}</p>
                      } @else {
                        <button type="button" (click)="doubleOrNothing('match_cards', $event)"
                          class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                                 font-extrabold tracking-wide active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                          ⚡ {{ t('powerups.doubleOrNothing.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.double_or_nothing }}
                        </button>
                      }
                    </div>
                  } @else if (canPaidPlace('match_cards')) {
                    <div class="px-4 pb-3">
                      <button type="button" (click)="startPaidPlace('match_cards')"
                        class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               text-sm font-extrabold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                        {{ t('powerups.paidPlace.offerCards') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                      </button>
                    </div>
                  }
                }
                @if (cardsOpen) {
                <div class="px-4 pb-4">
                @if (!isLockedYet() || placingCards) {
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
                  @if (placingCards) {
                    @if (selectedCardsRange) {
                      <!-- Repesca: pay coins to place this forgotten cards pick. -->
                      <button
                        type="button"
                        (click)="paidPlaceCards()"
                        class="w-full mt-3 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('powerups.paidPlace.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                      </button>
                    }
                  } @else if (selectedCardsRange && (!myCardsPrediction || myCardsPrediction.range !== selectedCardsRange)) {
                    <button
                      type="button"
                      (click)="submitCardsPrediction()"
                      class="w-full mt-3 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                             font-extrabold tracking-wide shadow-sabios-glow
                             hover:brightness-105 active:scale-[0.98] transition-all">
                      {{ t('common.save') }}
                    </button>
                  }
                  <!-- Doble o nada: stake coins on this own cards pick (x2 / lose). -->
                  @if (coinsOn() && doubleWindowOpen() && myCardsPrediction
                       && (!selectedCardsRange || myCardsPrediction.range === selectedCardsRange)) {
                    @if (hasDoubledProp('match_cards')) {
                      <p class="mt-3 text-center text-[11px] font-extrabold uppercase tracking-wider
                                text-sabios-accent">⚡ {{ t('powerups.doubleOrNothing.activeShort') }}</p>
                    } @else {
                      <button
                        type="button"
                        (click)="doubleOrNothing('match_cards', $event)"
                        class="w-full mt-3 py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               font-extrabold tracking-wide active:scale-[0.98] transition-all
                               inline-flex items-center justify-center gap-2">
                        ⚡ {{ t('powerups.doubleOrNothing.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.double_or_nothing }}
                      </button>
                    }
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
                  } @else if (canPaidPlace('match_cards')) {
                    <!-- Repesca: jornada locked, match upcoming → pay to place. -->
                    <button
                      type="button"
                      (click)="startPaidPlace('match_cards')"
                      class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                             text-sm font-extrabold active:scale-[0.98] transition-all
                             inline-flex items-center justify-center gap-2">
                      {{ t('powerups.paidPlace.offerCards') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                    </button>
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
                  <span class="text-sm font-bold text-sabios-primary inline-flex items-center flex-shrink-0">
                    <span aria-hidden="true" class="mr-2">&#x2B50;</span>
                    MVP del partido
                  </span>
                  <span class="flex items-center gap-2 min-w-0 flex-1 justify-end">
                    @if (myMvpPrediction) {
                      <span class="text-xs font-bold text-sabios-accent truncate min-w-0">{{ mvpPlayerName(myMvpPrediction.playerId) }}</span>
                    }
                    <ion-icon name="chevron-down" class="text-sabios-muted transition-transform flex-shrink-0" [class.rotate-180]="mvpOpen"></ion-icon>
                  </span>
                </button>
                @if (!mvpOpen) {
                  @if (coinsOn() && doubleWindowOpen() && myMvpPrediction
                       && (!selectedMvpPlayerId || myMvpPrediction.playerId === selectedMvpPlayerId)) {
                    <div class="px-4 pb-3">
                      @if (hasDoubledProp('match_mvp')) {
                        <p class="text-center text-[11px] font-extrabold uppercase tracking-wider text-sabios-accent">⚡ {{ t('powerups.doubleOrNothing.activeShort') }}</p>
                      } @else {
                        <button type="button" (click)="doubleOrNothing('match_mvp', $event)"
                          class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                                 font-extrabold tracking-wide active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                          ⚡ {{ t('powerups.doubleOrNothing.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.double_or_nothing }}
                        </button>
                      }
                    </div>
                  } @else if (canPaidPlace('match_mvp')) {
                    <div class="px-4 pb-3">
                      <button type="button" (click)="startPaidPlace('match_mvp')"
                        class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               text-sm font-extrabold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                        {{ t('powerups.paidPlace.offerMvp') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                      </button>
                    </div>
                  }
                }
                @if (mvpOpen) {
                <div class="px-4 pb-4">
                @if (!isLockedYet() || placingMvp || repickingMvp) {
                  <!-- Team tabs (crest + code) so the picker shows one team at a
                       time — cuts the scroll roughly in half. -->
                  <div class="flex gap-2 mb-3">
                    <button type="button" (click)="pickerTab.mvp = 'home'" [ngClass]="teamTabClass('mvp', 'home')"
                      class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl
                             text-xs font-bold uppercase tracking-wider transition-all">
                      @if (match.homeTeam?.crestUrl) {
                        <img [src]="match.homeTeam!.crestUrl!" alt="" class="w-5 h-5 object-contain" />
                      } @else {
                        <span class="text-base">{{ (match.homeTeam?.code || '') | flag }}</span>
                      }
                      {{ match.homeTeam?.code }}
                    </button>
                    <button type="button" (click)="pickerTab.mvp = 'away'" [ngClass]="teamTabClass('mvp', 'away')"
                      class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl
                             text-xs font-bold uppercase tracking-wider transition-all">
                      @if (match.awayTeam?.crestUrl) {
                        <img [src]="match.awayTeam!.crestUrl!" alt="" class="w-5 h-5 object-contain" />
                      } @else {
                        <span class="text-base">{{ (match.awayTeam?.code || '') | flag }}</span>
                      }
                      {{ match.awayTeam?.code }}
                    </button>
                  </div>
                  @for (g of groupedPlayers(activeTabPlayers('mvp')); track g.bucket) {
                    <p class="px-1 mt-2 mb-1 text-[10px] uppercase tracking-[0.16em] font-extrabold text-sabios-muted">
                      {{ t(positionLabelKey(g.bucket)) }}
                    </p>
                    <div class="grid grid-cols-2 gap-1.5">
                      @for (p of g.players; track p.id) {
                        <button type="button" (click)="selectedMvpPlayerId = p.id"
                          class="px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition-all ring-1"
                          [class]="selectedMvpPlayerId === p.id
                            ? 'bg-sabios-gold/20 text-sabios-primary ring-sabios-gold'
                            : 'bg-sabios-bg text-sabios-primary ring-black/5 active:scale-95'">
                          {{ p.name }}
                        </button>
                      }
                    </div>
                  }
                  @if (placingMvp) {
                    @if (selectedMvpPlayerId) {
                      <!-- Repesca: pay coins to place this forgotten MVP pick. -->
                      <button
                        type="button"
                        (click)="paidPlaceMvp()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('powerups.paidPlace.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                      </button>
                    }
                  } @else if (selectedMvpPlayerId && (!myMvpPrediction || myMvpPrediction.playerId !== selectedMvpPlayerId)) {
                    @if (repickWindowOpen() && myMvpPrediction) {
                      <button
                        type="button"
                        (click)="repickMvp()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('powerups.repick.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.repick }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        (click)="submitMvpPrediction()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('common.save') }}
                      </button>
                    }
                  }
                  <!-- Doble o nada: stake coins on this own MVP pick (x2 / lose). -->
                  @if (coinsOn() && doubleWindowOpen() && myMvpPrediction
                       && (!selectedMvpPlayerId || myMvpPrediction.playerId === selectedMvpPlayerId)) {
                    @if (hasDoubledProp('match_mvp')) {
                      <p class="mt-3 text-center text-[11px] font-extrabold uppercase tracking-wider
                                text-sabios-accent">⚡ {{ t('powerups.doubleOrNothing.activeShort') }}</p>
                    } @else {
                      <button
                        type="button"
                        (click)="doubleOrNothing('match_mvp', $event)"
                        class="w-full mt-3 py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               font-extrabold tracking-wide active:scale-[0.98] transition-all
                               inline-flex items-center justify-center gap-2">
                        ⚡ {{ t('powerups.doubleOrNothing.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.double_or_nothing }}
                      </button>
                    }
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
                    @if (repickWindowOpen()) {
                      <!-- Jornada started, match upcoming: pay to change an existing pick. -->
                      <button type="button" (click)="startRepick('match_mvp')"
                        class="w-full mt-3 py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               text-sm font-extrabold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                        {{ t('powerups.repick.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.repick }}
                      </button>
                    }
                  } @else if (canPaidPlace('match_mvp')) {
                    <!-- Repesca: jornada locked, match upcoming → pay to place. -->
                    <button
                      type="button"
                      (click)="startPaidPlace('match_mvp')"
                      class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                             text-sm font-extrabold active:scale-[0.98] transition-all
                             inline-flex items-center justify-center gap-2">
                      {{ t('powerups.paidPlace.offerMvp') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                    </button>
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
                  <span class="text-sm font-bold text-sabios-primary inline-flex items-center flex-shrink-0">
                    <span aria-hidden="true" class="mr-2">&#x26BD;</span>
                    Goleador del partido
                  </span>
                  <span class="flex items-center gap-2 min-w-0 flex-1 justify-end">
                    @if (myScorerPrediction) {
                      <span class="text-xs font-bold text-sabios-accent truncate min-w-0">{{ scorerPlayerName(myScorerPrediction.playerId) }}</span>
                    }
                    <ion-icon name="chevron-down" class="text-sabios-muted transition-transform flex-shrink-0" [class.rotate-180]="scorerOpen"></ion-icon>
                  </span>
                </button>
                @if (!scorerOpen) {
                  @if (coinsOn() && doubleWindowOpen() && myScorerPrediction
                       && (!selectedScorerPlayerId || myScorerPrediction.playerId === selectedScorerPlayerId)) {
                    <div class="px-4 pb-3">
                      @if (hasDoubledProp('match_scorer')) {
                        <p class="text-center text-[11px] font-extrabold uppercase tracking-wider text-sabios-accent">⚡ {{ t('powerups.doubleOrNothing.activeShort') }}</p>
                      } @else {
                        <button type="button" (click)="doubleOrNothing('match_scorer', $event)"
                          class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                                 font-extrabold tracking-wide active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                          ⚡ {{ t('powerups.doubleOrNothing.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.double_or_nothing }}
                        </button>
                      }
                    </div>
                  } @else if (canPaidPlace('match_scorer')) {
                    <div class="px-4 pb-3">
                      <button type="button" (click)="startPaidPlace('match_scorer')"
                        class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               text-sm font-extrabold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                        {{ t('powerups.paidPlace.offerScorer') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                      </button>
                    </div>
                  }
                }
                @if (scorerOpen) {
                <div class="px-4 pb-4">
                @if (!isLockedYet() || placingScorer || repickingScorer) {
                  <p class="text-xs text-sabios-muted mb-3">Elige un jugador: ganas puntos por cada gol que marque (doblete = doble, triplete = triple).</p>
                  <!-- Team tabs — one team at a time to cut scrolling. -->
                  <div class="flex gap-2 mb-3">
                    <button type="button" (click)="pickerTab.scorer = 'home'" [ngClass]="teamTabClass('scorer', 'home')"
                      class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl
                             text-xs font-bold uppercase tracking-wider transition-all">
                      @if (match.homeTeam?.crestUrl) {
                        <img [src]="match.homeTeam!.crestUrl!" alt="" class="w-5 h-5 object-contain" />
                      } @else {
                        <span class="text-base">{{ (match.homeTeam?.code || '') | flag }}</span>
                      }
                      {{ match.homeTeam?.code }}
                    </button>
                    <button type="button" (click)="pickerTab.scorer = 'away'" [ngClass]="teamTabClass('scorer', 'away')"
                      class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl
                             text-xs font-bold uppercase tracking-wider transition-all">
                      @if (match.awayTeam?.crestUrl) {
                        <img [src]="match.awayTeam!.crestUrl!" alt="" class="w-5 h-5 object-contain" />
                      } @else {
                        <span class="text-base">{{ (match.awayTeam?.code || '') | flag }}</span>
                      }
                      {{ match.awayTeam?.code }}
                    </button>
                  </div>
                  @for (g of groupedPlayers(activeTabPlayers('scorer')); track g.bucket) {
                    <p class="px-1 mt-2 mb-1 text-[10px] uppercase tracking-[0.16em] font-extrabold text-sabios-muted">
                      {{ t(positionLabelKey(g.bucket)) }}@if (scorerBucketPoints(g.bucket) !== null) {<span class="ml-1.5 text-sabios-accent normal-case tracking-normal">· {{ scorerBucketPoints(g.bucket) }} pts</span>}
                    </p>
                    <div class="grid grid-cols-2 gap-1.5">
                      @for (p of g.players; track p.id) {
                        <button type="button" (click)="selectedScorerPlayerId = p.id"
                          class="px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition-all ring-1"
                          [class]="selectedScorerPlayerId === p.id
                            ? 'bg-sabios-gold/20 text-sabios-primary ring-sabios-gold'
                            : 'bg-sabios-bg text-sabios-primary ring-black/5 active:scale-95'">
                          {{ p.name }}
                        </button>
                      }
                    </div>
                  }
                  @if (placingScorer) {
                    @if (selectedScorerPlayerId) {
                      <!-- Repesca: pay coins to place this forgotten goalscorer pick. -->
                      <button
                        type="button"
                        (click)="paidPlaceScorer()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('powerups.paidPlace.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                      </button>
                    }
                  } @else if (selectedScorerPlayerId && (!myScorerPrediction || myScorerPrediction.playerId !== selectedScorerPlayerId)) {
                    @if (repickWindowOpen() && myScorerPrediction) {
                      <button
                        type="button"
                        (click)="repickScorer()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('powerups.repick.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.repick }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        (click)="submitScorerPrediction()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('common.save') }}
                      </button>
                    }
                  }
                  <!-- Doble o nada: stake coins on this own goalscorer pick (x2 / lose). -->
                  @if (coinsOn() && doubleWindowOpen() && myScorerPrediction
                       && (!selectedScorerPlayerId || myScorerPrediction.playerId === selectedScorerPlayerId)) {
                    @if (hasDoubledProp('match_scorer')) {
                      <p class="mt-3 text-center text-[11px] font-extrabold uppercase tracking-wider
                                text-sabios-accent">⚡ {{ t('powerups.doubleOrNothing.activeShort') }}</p>
                    } @else {
                      <button
                        type="button"
                        (click)="doubleOrNothing('match_scorer', $event)"
                        class="w-full mt-3 py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               font-extrabold tracking-wide active:scale-[0.98] transition-all
                               inline-flex items-center justify-center gap-2">
                        ⚡ {{ t('powerups.doubleOrNothing.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.double_or_nothing }}
                      </button>
                    }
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
                    @if (repickWindowOpen()) {
                      <!-- Jornada started, match upcoming: pay to change an existing pick. -->
                      <button type="button" (click)="startRepick('match_scorer')"
                        class="w-full mt-3 py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               text-sm font-extrabold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                        {{ t('powerups.repick.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.repick }}
                      </button>
                    }
                  } @else if (canPaidPlace('match_scorer')) {
                    <!-- Repesca: jornada locked, match upcoming → pay to place. -->
                    <button
                      type="button"
                      (click)="startPaidPlace('match_scorer')"
                      class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                             text-sm font-extrabold active:scale-[0.98] transition-all
                             inline-flex items-center justify-center gap-2">
                      {{ t('powerups.paidPlace.offerScorer') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                    </button>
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

              <!-- match_assister (collapsible) -->
              <div class="bg-white rounded-2xl ring-1 ring-amber-300/50 shadow-sabios-card overflow-hidden mt-3">
                <button type="button" (click)="assisterOpen = !assisterOpen"
                  class="w-full flex items-center justify-between gap-2 px-4 py-3 text-left">
                  <span class="text-sm font-bold text-sabios-primary inline-flex items-center flex-shrink-0">
                    <span aria-hidden="true" class="mr-2">&#x26A1;</span>
                    Asistente del partido
                  </span>
                  <span class="flex items-center gap-2 min-w-0 flex-1 justify-end">
                    @if (myAssisterPrediction) {
                      <span class="text-xs font-bold text-sabios-accent truncate min-w-0">{{ assisterPlayerName(myAssisterPrediction.playerId) }}</span>
                    }
                    <ion-icon name="chevron-down" class="text-sabios-muted transition-transform flex-shrink-0" [class.rotate-180]="assisterOpen"></ion-icon>
                  </span>
                </button>
                @if (!assisterOpen) {
                  @if (coinsOn() && doubleWindowOpen() && myAssisterPrediction
                       && (!selectedAssisterPlayerId || myAssisterPrediction.playerId === selectedAssisterPlayerId)) {
                    <div class="px-4 pb-3">
                      @if (hasDoubledProp('match_assister')) {
                        <p class="text-center text-[11px] font-extrabold uppercase tracking-wider text-sabios-accent">⚡ {{ t('powerups.doubleOrNothing.activeShort') }}</p>
                      } @else {
                        <button type="button" (click)="doubleOrNothing('match_assister', $event)"
                          class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                                 font-extrabold tracking-wide active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                          ⚡ {{ t('powerups.doubleOrNothing.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.double_or_nothing }}
                        </button>
                      }
                    </div>
                  } @else if (canPaidPlace('match_assister')) {
                    <div class="px-4 pb-3">
                      <button type="button" (click)="startPaidPlace('match_assister')"
                        class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               text-sm font-extrabold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                        {{ t('powerups.paidPlace.offerAssister') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                      </button>
                    </div>
                  }
                }
                @if (assisterOpen) {
                <div class="px-4 pb-4">
                @if (!isLockedYet() || placingAssister || repickingAssister) {
                  <p class="text-xs text-sabios-muted mb-3">Elige un jugador: ganas puntos por cada asistencia que reparta (doble = doble, triple = triple).</p>
                  <!-- Team tabs — one team at a time to cut scrolling. -->
                  <div class="flex gap-2 mb-3">
                    <button type="button" (click)="pickerTab.assister = 'home'" [ngClass]="teamTabClass('assister', 'home')"
                      class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl
                             text-xs font-bold uppercase tracking-wider transition-all">
                      @if (match.homeTeam?.crestUrl) {
                        <img [src]="match.homeTeam!.crestUrl!" alt="" class="w-5 h-5 object-contain" />
                      } @else {
                        <span class="text-base">{{ (match.homeTeam?.code || '') | flag }}</span>
                      }
                      {{ match.homeTeam?.code }}
                    </button>
                    <button type="button" (click)="pickerTab.assister = 'away'" [ngClass]="teamTabClass('assister', 'away')"
                      class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl
                             text-xs font-bold uppercase tracking-wider transition-all">
                      @if (match.awayTeam?.crestUrl) {
                        <img [src]="match.awayTeam!.crestUrl!" alt="" class="w-5 h-5 object-contain" />
                      } @else {
                        <span class="text-base">{{ (match.awayTeam?.code || '') | flag }}</span>
                      }
                      {{ match.awayTeam?.code }}
                    </button>
                  </div>
                  @for (g of groupedPlayers(activeTabPlayers('assister')); track g.bucket) {
                    <p class="px-1 mt-2 mb-1 text-[10px] uppercase tracking-[0.16em] font-extrabold text-sabios-muted">
                      {{ t(positionLabelKey(g.bucket)) }}
                    </p>
                    <div class="grid grid-cols-2 gap-1.5">
                      @for (p of g.players; track p.id) {
                        <button type="button" (click)="selectedAssisterPlayerId = p.id"
                          class="px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition-all ring-1"
                          [class]="selectedAssisterPlayerId === p.id
                            ? 'bg-sabios-gold/20 text-sabios-primary ring-sabios-gold'
                            : 'bg-sabios-bg text-sabios-primary ring-black/5 active:scale-95'">
                          {{ p.name }}
                        </button>
                      }
                    </div>
                  }
                  @if (placingAssister) {
                    @if (selectedAssisterPlayerId) {
                      <!-- Repesca: pay coins to place this forgotten assister pick. -->
                      <button
                        type="button"
                        (click)="paidPlaceAssister()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('powerups.paidPlace.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                      </button>
                    }
                  } @else if (selectedAssisterPlayerId && (!myAssisterPrediction || myAssisterPrediction.playerId !== selectedAssisterPlayerId)) {
                    @if (repickWindowOpen() && myAssisterPrediction) {
                      <button
                        type="button"
                        (click)="repickAssister()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('powerups.repick.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.repick }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        (click)="submitAssisterPrediction()"
                        class="w-full mt-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                               font-extrabold tracking-wide shadow-sabios-glow
                               hover:brightness-105 active:scale-[0.98] transition-all">
                        {{ t('common.save') }}
                      </button>
                    }
                  }
                  <!-- Doble o nada: stake coins on this own assister pick (x2 / lose). -->
                  @if (coinsOn() && doubleWindowOpen() && myAssisterPrediction
                       && (!selectedAssisterPlayerId || myAssisterPrediction.playerId === selectedAssisterPlayerId)) {
                    @if (hasDoubledProp('match_assister')) {
                      <p class="mt-3 text-center text-[11px] font-extrabold uppercase tracking-wider
                                text-sabios-accent">⚡ {{ t('powerups.doubleOrNothing.activeShort') }}</p>
                    } @else {
                      <button
                        type="button"
                        (click)="doubleOrNothing('match_assister', $event)"
                        class="w-full mt-3 py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               font-extrabold tracking-wide active:scale-[0.98] transition-all
                               inline-flex items-center justify-center gap-2">
                        ⚡ {{ t('powerups.doubleOrNothing.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.double_or_nothing }}
                      </button>
                    }
                  }
                } @else {
                  @if (myAssisterPrediction) {
                    <div class="flex items-center gap-2 text-sm flex-wrap">
                      <span class="font-semibold text-sabios-primary">Tu prediccion:</span>
                      <span class="px-2 py-1 rounded-lg bg-sabios-bg font-bold">{{ assisterPlayerName(myAssisterPrediction.playerId) }}</span>
                    </div>
                    @if (matchAssisterNames().length) {
                      <p class="text-xs text-sabios-muted mt-2">Asistentes: {{ matchAssisterNames().join(', ') }}</p>
                    }
                    @if (repickWindowOpen()) {
                      <!-- Jornada started, match upcoming: pay to change an existing pick. -->
                      <button type="button" (click)="startRepick('match_assister')"
                        class="w-full mt-3 py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                               text-sm font-extrabold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2">
                        {{ t('powerups.repick.cta') }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.repick }}
                      </button>
                    }
                  } @else if (canPaidPlace('match_assister')) {
                    <!-- Repesca: jornada locked, match upcoming → pay to place. -->
                    <button
                      type="button"
                      (click)="startPaidPlace('match_assister')"
                      class="w-full py-2.5 rounded-xl bg-white text-sabios-primary ring-1 ring-sabios-accent/40
                             text-sm font-extrabold active:scale-[0.98] transition-all
                             inline-flex items-center justify-center gap-2">
                      {{ t('powerups.paidPlace.offerAssister') }}<img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ PAID_PLACE_COST }}
                    </button>
                  } @else {
                    <p class="text-sm text-sabios-muted text-center">No predijiste el asistente.</p>
                  }
                  @if (othersAssister.length) {
                    <div class="mt-3 pt-3 reveal-sep">
                      <p class="text-[11px] font-bold uppercase tracking-wider text-sabios-muted mb-2">Resto de la liga</p>
                      @for (o of othersAssister; track o.userId) {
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

        <!-- Bottom clearance. On non-PLATINUM leagues a FREE-tier user may see
             the fixed ad banner (footer ~72px + banner ~88px), so reserve
             enough space that the "Desbloquear PLATINUM" block scrolls clear of
             it. PLATINUM has no ad → smaller spacer. -->
        <div [class]="selectedLeague?.tier === 'platinum' ? 'h-24' : 'h-48'"></div>
      } @else {
        <div class="px-4 pt-8">
          <ion-skeleton-text animated="true" style="width: 100%; height: 220px; border-radius: 16px;"></ion-skeleton-text>
        </div>
      }
    </ion-content>

    <!-- Sabotage modal: change a rival's match_exact pick with the same score
         picker the user uses for their own prediction, using local state so it
         never touches the user's own edit bindings. -->
    <ion-modal
      [isOpen]="sabotageOpen"
      [initialBreakpoint]="0.5"
      [breakpoints]="[0, 0.5, 0.95]"
      handle="true"
      (didDismiss)="closeSabotageModal()">
      <ng-template>
        <div class="sabotage-sheet">
          <div class="flex items-center justify-between mb-1">
            <h2 class="text-base font-display font-extrabold text-sabios-primary">
              {{ t('powerups.sabotage.cta') }}
            </h2>
            <button type="button" (click)="closeSabotageModal()"
              [attr.aria-label]="t('common.cancel')"
              class="w-9 h-9 inline-flex items-center justify-center rounded-full
                     bg-sabios-bg text-sabios-muted active:scale-95 transition-all">
              <ion-icon name="close"></ion-icon>
            </button>
          </div>

          @if (sabotageTarget) {
            <p class="text-sm text-sabios-muted mb-4">
              {{ t('powerups.sabotage.modalSubtitle', { name: sabotageTarget.displayName }) }}
            </p>
          }

          <!-- Match context (mirrors the scoreboard layout) -->
          <div class="flex items-center justify-around gap-3 mb-5">
            <div class="flex-1 flex flex-col items-center gap-1.5">
              @if (match?.homeTeam?.crestUrl) {
                <img [src]="match!.homeTeam!.crestUrl!" alt="" class="w-10 h-10 object-contain mx-auto" />
              } @else {
                <span class="text-4xl leading-none">{{ (match?.homeTeam?.code || '') | flag }}</span>
              }
              <div class="text-xs font-bold text-sabios-primary">{{ match?.homeTeam?.code }}</div>
            </div>
            <span class="text-sabios-muted font-bold text-sm uppercase tracking-wider">{{ t('match.vs') }}</span>
            <div class="flex-1 flex flex-col items-center gap-1.5">
              @if (match?.awayTeam?.crestUrl) {
                <img [src]="match!.awayTeam!.crestUrl!" alt="" class="w-10 h-10 object-contain mx-auto" />
              } @else {
                <span class="text-4xl leading-none">{{ (match?.awayTeam?.code || '') | flag }}</span>
              }
              <div class="text-xs font-bold text-sabios-primary">{{ match?.awayTeam?.code }}</div>
            </div>
          </div>

          <!-- Score steppers (local modal state) -->
          <div class="flex items-center justify-center gap-5 mb-6">
            <div class="flex flex-col items-center gap-2">
              <button type="button" (click)="bumpSabotage('home', 1)"
                class="sabios-stepper-btn" aria-label="+">
                <ion-icon name="chevron-up"></ion-icon>
              </button>
              <span class="sabios-stepper-value">{{ sabotageHome }}</span>
              <button type="button" (click)="bumpSabotage('home', -1)"
                class="sabios-stepper-btn" aria-label="-">
                <ion-icon name="chevron-down"></ion-icon>
              </button>
            </div>
            <span class="text-sabios-primary font-extrabold text-3xl pb-1">–</span>
            <div class="flex flex-col items-center gap-2">
              <button type="button" (click)="bumpSabotage('away', 1)"
                class="sabios-stepper-btn" aria-label="+">
                <ion-icon name="chevron-up"></ion-icon>
              </button>
              <span class="sabios-stepper-value">{{ sabotageAway }}</span>
              <button type="button" (click)="bumpSabotage('away', -1)"
                class="sabios-stepper-btn" aria-label="-">
                <ion-icon name="chevron-down"></ion-icon>
              </button>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button type="button" (click)="closeSabotageModal()"
              class="flex-1 py-3 rounded-xl bg-sabios-bg text-sabios-primary font-semibold
                     hover:brightness-95 active:scale-[0.98] transition-all">
              {{ t('common.cancel') }}
            </button>
            <button type="button" (click)="confirmSabotage($event)"
              class="flex-1 py-3 rounded-xl bg-sabios-danger text-white
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all">
              {{ sabotageConfirmLabel() }} <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14" class="inline-block align-text-bottom" style="width:14px;height:14px;" />{{ POWER_UP_COST.sabotage }}
            </button>
          </div>
        </div>
      </ng-template>
    </ion-modal>

    <app-footer active="matches"></app-footer>
    </ng-container>
  `,
  styles: [`
    .sabotage-sheet {
      padding: 20px 18px calc(20px + env(safe-area-inset-bottom));
      background: var(--sabios-card, #fff);
    }
    .sabios-stepper-btn {
      width: 48px;
      height: 40px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px;
      background: var(--sabios-bg, #f5f7fb);
      color: var(--sabios-primary, #0b1d3a);
      font-size: 20px;
      transition: transform 120ms, filter 120ms;
    }
    .sabios-stepper-btn:active { transform: scale(0.92); filter: brightness(0.95); }
    .sabios-stepper-value {
      min-width: 56px;
      text-align: center;
      font-size: 34px;
      font-weight: 800;
      color: var(--sabios-primary, #0b1d3a);
      line-height: 1;
    }
    :host-context(.dark) .sabotage-sheet { background: #0e1e34; }
    :host-context(.dark) .sabios-stepper-btn { background: #06121e; color: #f5f7fb; }
    :host-context(.dark) .sabios-stepper-value { color: #f5f7fb; }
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
      background: var(--sb-grad-gold);
      color: #0b1d3a;
      box-shadow: var(--sb-glow-gold), var(--sb-inset-hi);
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
    :host-context(.dark) .ring-black\\/5 { --tw-ring-color: rgba(255, 255, 255, 0.1) !important; }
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
  private readonly powerUpApi = inject(PowerUpApi);
  private readonly powerUpStore = inject(PowerUpStore);
  private readonly walletStore = inject(WalletStore);
  private readonly transloco = inject(TranslocoService);
  private readonly shareService = inject(PredictionShareService);
  private readonly adSuppression = inject(AdSuppressionService);
  private readonly interstitial = inject(InterstitialAdService);
  private readonly apiClient = inject(ApiClient);
  private readonly haptics = inject(HapticsService);

  /** Active team tab in the player pickers (MVP/scorer/assister) — cuts scroll. */
  /** Pestaña de equipo por picker — independientes (elegir equipo en el
   *  goleador no debe mover la pestaña del asistente ni la del MVP). */
  public pickerTab: Record<'mvp' | 'scorer' | 'assister', 'home' | 'away'> = {
    mvp: 'home',
    scorer: 'home',
    assister: 'home',
  };

  /** Per-position goalscorer points from THIS league's scoring rules (reactive). */
  private scorerPointsByBucket: Partial<Record<PositionBucket, number>> = {};
  private readonly flagPipe = new FlagPipe();

  /** Display-only power-up costs (the authoritative debit is server-side). */
  protected readonly POWER_UP_COST = POWER_UP_COST;

  /** Sabotage modal state (local — never reuses the user's own edit bindings). */
  public sabotageOpen = false;
  public sabotageTarget: MatchPredictionPick | null = null;
  public sabotageHome = 0;
  public sabotageAway = 0;

  public matchId: string | null = null;
  public match: MatchLike | null = null;
  /**
   * Raw fixture (carries `competitionCode` + `matchday`) and the full fixtures
   * list, used by the per-jornada lock mirror for club competitions (PD/CL).
   */
  private rawMatch: Match | null = null;
  private allMatches: Match[] = [];

  /** All leagues the user is a member of (unfiltered). */
  private allLeagues: League[] = [];
  /** Leagues shown in the pill strip — filtered to the fixture's competition. */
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

  /** Everyone-else's picks in the selected league (post-reveal only). */
  public othersPredictions: MatchPredictionPick[] = [];

  /**
   * Pre-reveal roster of league-mates who predicted (coins-enabled leagues
   * only): names without scores, each sabotageable before THIS match kicks off.
   * Excludes self. Empty after reveal or when coins are disabled.
   */
  public predictors: MatchPredictionPick[] = [];

  /**
   * The caller's own pre-reveal roster row — its `shielded` flag drives the
   * "Proteger mi predicción" button's active state before the match kicks off.
   */
  public myPredictorRow: MatchPredictionPick | null = null;

  /** True once THIS match kicked off (actual picks/scores revealed by backend). */
  public revealed = false;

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

  /** Whether THIS page is currently force-hiding the ad banner (platinum). */
  private adSuppressed = false;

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
    { value: 'high', label: 'Más de 5' },
  ];
  public selectedCardsRange: MatchCardsRange | null = null;
  public myCardsPrediction: MatchCardsPayload | null = null;

  /** PLATINUM: match_mvp prediction state. */
  public selectedMvpPlayerId = '';
  public myMvpPrediction: MatchMvpPayload | null = null;

  /** PLATINUM: match_scorer prediction state. */
  public selectedScorerPlayerId = '';
  public myScorerPrediction: MatchScorerPayload | null = null;

  /** PLATINUM: match_assister prediction state. */
  public selectedAssisterPlayerId = '';
  public myAssisterPrediction: MatchAssisterPayload | null = null;

  /**
   * Other league members' PLATINUM per-match picks, revealed once the match
   * kicks off (empty before lock, on non-platinum leagues, or when nobody else
   * predicted). Self is excluded — the owner's pick already shows above.
   */
  public othersCards: RevealPick[] = [];
  public othersMvp: RevealPick[] = [];
  public othersScorer: RevealPick[] = [];
  public othersAssister: RevealPick[] = [];

  /**
   * Collapsed/expanded state for the PLATINUM per-match prediction cards.
   * Collapsed by default so the page stays short — each card expands on tap.
   */
  public cardsOpen = false;
  public mvpOpen = false;
  public scorerOpen = false;
  public assisterOpen = false;

  /** Paid-repick edit mode (post-lock player re-selection for MVP / scorer / assister). */
  public repickingMvp = false;
  public repickingScorer = false;
  public repickingAssister = false;

  /**
   * Paid-place (repesca) edit mode: the user opened the picker for a forgotten
   * match-level pick while the jornada is LOCKED but this match has not kicked off.
   * On confirm the picker routes to the paid-place flow instead of a free place.
   */
  public placingExact = false;
  public placingCards = false;
  public placingMvp = false;
  public placingScorer = false;
  public placingAssister = false;

  private livePollingId: ReturnType<typeof setInterval> | null = null;
  private visibilityHandler = () => this.onVisibilityChange();

  /**
   * La transición de página de Ionic (~500 ms) compite con la ráfaga de
   * fetches + change detection si se lanzan en ngOnInit: la página entrante
   * se veía congelada (lista anterior + header flotante) hasta ~1,5 s. El
   * pintado inicial sale de los stores cacheados (síncrono); TODA la red se
   * pospone a ionViewDidEnter (transición terminada).
   */
  private viewEntered = false;
  private pendingCoreFetch = true;
  private pendingLeagueFetch = false;

  public ionViewDidEnter(): void {
    this.viewEntered = true;
    if (this.pendingCoreFetch) {
      this.pendingCoreFetch = false;
      this.runCoreFetches();
    } else if (this.matchId) {
      // Re-entrada (volver desde otra pantalla): refresca solo el marcador.
      this.matchApi.fetchById(this.matchId).catch(() => {});
    }
    if (this.pendingLeagueFetch) {
      this.pendingLeagueFetch = false;
      this.reloadLeagueData();
    }
    this.startLivePolling();
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  public ionViewDidLeave(): void {
    this.stopLivePolling();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.releaseAdSuppression();
    // Natural break point: occasionally show a full-screen ad to FREE users
    // (heavily gated inside the service so it stays subtle).
    this.interstitial.maybeShow();
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    this.stopLivePolling();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.releaseAdSuppression();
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
        // The fixture can arrive after the league list — now that we know its
        // competition, narrow the pill strip to leagues of that competition.
        this.rescopeLeaguesToCompetition();
      }
    });
    // Sibling fixtures power the per-jornada lock for club comps (PD/CL): the
    // whole matchday locks once its first fixture kicks off. Mirror of the
    // backend `PredictionStartGate.matchdayStarted`. WC ignores this list.
    this.subscribe(this.matchApi.all$(), (ms) => { this.allMatches = ms; });
    // Las 858 fixtures suelen venir calientes de la pantalla anterior:
    // re-descargar + re-parsear 350KB en cada visita congelaba el primer
    // render. Solo se pide a la red con el store frío (el marcador de ESTE
    // partido se refresca siempre vía fetchById).
    if (this.allMatches.length === 0) {
      this.matchApi.fetchAll().catch(() => {});
    }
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
      this.allLeagues = ls;
      this.hasPlatinumLeague = ls.some((l) => l.tier === 'platinum');
      // Pill strip lists only leagues bound to THIS fixture's competition
      // (a CL match shows only CL leagues, etc.). Until the fixture loads this
      // returns all leagues.
      this.leagues = this.scopedForCompetition(ls);
      // If the URL didn't pin a league, default to the first one.
      if (!this.selectedLeagueId && this.leagues.length > 0) {
        this.selectedLeagueId = this.leagues[0].id;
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

    // Los fetches de red arrancan en ionViewDidEnter (transición terminada);
    // el primer render sale de los stores cacheados de la pantalla anterior.
    this.pendingCoreFetch = true;
  }

  /** Red inicial: marcador fresco de ESTE partido + colecciones que falten. */
  private runCoreFetches(): void {
    const id = this.matchId;
    if (!id) return;
    defer(async () => {
      try {
        // Igual que las fixtures: equipos (19KB) y sobre todo jugadores
        // (420KB) no cambian durante la sesión — con el store caliente no
        // se re-piden y el partido pinta al instante.
        const wants: Promise<void>[] = [this.matchApi.fetchById(id)];
        if (this.teamStore.syncCount() === 0) wants.push(this.tournamentApi.fetchTeams());
        if (this.playerStore.syncCount() === 0) wants.push(this.tournamentApi.fetchPlayers());
        if (this.allLeagues.length === 0) wants.push(this.leagueApi.fetchAll());
        await Promise.all(wants);
      } catch {
        // Silent: the stores will retry on next mount.
      }
      // Players/teams may have arrived AFTER the fixture, so re-derive the
      // rosters and refresh: `mvpPlayerName()` etc. use `syncById` at render
      // time and there's no player-store subscription to re-run CD, so a pick's
      // name would otherwise stay "Jugador desconocido" until the next tap.
      if (this.rawMatch) this.loadMatchPlayers(this.rawMatch);
      this.cdr.markForCheck();
    });
  }

  /** Leagues bound to the current fixture's competition (a CL match lists only
   *  CL leagues, a WC match only WC leagues). Returns all leagues until the
   *  fixture is loaded. */
  private scopedForCompetition(leagues: League[]): League[] {
    if (!this.rawMatch) return [...leagues];
    const code = this.rawMatch.competitionCode ?? 'WC';
    return leagues.filter((l) => competitionOf(l) === code);
  }

  /** Re-filter the pill strip once the fixture's competition is known (the
   *  match can arrive after the league list). Only reloads league data if the
   *  active selection had to change. No-op when pinned to one league via URL. */
  private rescopeLeaguesToCompetition(): void {
    if (this.scopedToLeague) return;
    const filtered = this.scopedForCompetition(this.allLeagues);
    this.leagues = filtered;
    const prev = this.selectedLeagueId;
    const stillValid = !!prev && filtered.some((l) => l.id === prev);
    if (!stillValid) {
      this.selectedLeagueId = filtered.length > 0 ? filtered[0].id : null;
    }
    if (this.selectedLeagueId && this.selectedLeagueId !== prev) {
      this.reloadLeagueData();
    }
  }

  /** Switch scope to a different league chip. */
  public async selectLeague(leagueId: string): Promise<void> {
    if (this.selectedLeagueId === leagueId) return;
    this.selectedLeagueId = leagueId;
    this.editing = false;
    this.repickingMvp = false;
    this.repickingScorer = false;
    this.repickingAssister = false;
    this.placingExact = this.placingCards = this.placingMvp = this.placingScorer = this.placingAssister = false;
    this.othersPredictions = [];
    this.predictors = [];
    this.myPredictorRow = null;
    this.revealed = false;
    this.closeSabotageModal();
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

  /** Hide/show the global ad banner based on the selected league's tier. */
  private syncAdSuppression(): void {
    const shouldSuppress = this.selectedLeague?.tier === 'platinum';
    if (shouldSuppress && !this.adSuppressed) {
      this.adSuppression.suppress();
      this.adSuppressed = true;
    } else if (!shouldSuppress && this.adSuppressed) {
      this.adSuppression.release();
      this.adSuppressed = false;
    }
  }

  /** Release any ad suppression this page holds (on leave/destroy). */
  private releaseAdSuppression(): void {
    if (this.adSuppressed) {
      this.adSuppression.release();
      this.adSuppressed = false;
    }
  }

  /** Fetch predictions + match-in-league picks + reactions for the selected league. */
  private reloadLeagueData(): void {
    // PLATINUM is a premium, ad-free context — hide the banner while the
    // selected league is platinum (also stops it overlapping the PLATINUM
    // prediction sections at the bottom of the page).
    this.syncAdSuppression();
    const leagueId = this.selectedLeagueId;
    const matchId = this.matchId;
    if (!leagueId || !matchId) return;
    if (!this.viewEntered) {
      // Aún en transición: los datos cacheados ya pintan; la red espera a
      // ionViewDidEnter para no congelar la animación con change detection.
      this.pendingLeagueFetch = true;
      return;
    }
    defer(async () => {
      try {
        await Promise.all([
          this.predictionApi.fetchForLeague(leagueId),
          this.fetchMatchInLeague(leagueId, matchId),
          this.fetchMatchPlatinumInLeague(leagueId, matchId),
          this.reactionApi.fetchForMatch(leagueId, matchId),
          this.fetchScorerRules(leagueId),
        ]);
      } catch {
        // Silent.
      }
    });
  }

  private async fetchMatchInLeague(leagueId: string, matchId: string): Promise<void> {
    try {
      const result = await this.predictionApi.fetchMatchInLeague(leagueId, matchId);
      // `revealed` is the new field (match kicked off → scores visible). Legacy
      // WC / non-coins responses omit it, so fall back to the old `locked`
      // semantics to preserve the existing "reveal at kickoff" behaviour there.
      this.revealed = result.revealed ?? result.locked;

      // The caller's OWN roster row carries `shielded:true` even before reveal
      // (the backend exposes the shield state to its owner pre-kickoff). Always
      // recompute it from the latest response so the "tu predicción" card's
      // shield control flips to the active state right after a purchase.
      const myId = this.authStore.syncMe()?.id ?? '';
      this.myPredictorRow = result.predictions.find((p) => p.userId === myId) ?? null;

      if (this.revealed) {
        // After the match kicks off: full "Quién acertó" reveal (scores +
        // correctness + sabotage attribution).
        this.othersPredictions = result.predictions;
        this.predictors = [];
      } else {
        // Pre-reveal: in a coins-enabled league the backend returns the full
        // roster of who predicted (names, no scores) so rivals can be
        // sabotaged before kickoff. Exclude self — the user's own row is the
        // "tu predicción" card above with its own shield control.
        this.othersPredictions = [];
        this.predictors = result.predictions.filter(
          (p) => (p.predicted ?? true) && p.userId !== myId,
        );
      }
      this.cdr.markForCheck();
    } catch {
      this.othersPredictions = [];
      this.predictors = [];
      this.myPredictorRow = null;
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
      // Hydrate the (session-only) power-up store with the server-authoritative
      // active power-ups on our own picks, so the double-or-nothing / shield UI
      // reflects reality on re-entry (and we don't offer to re-buy what we own).
      // Must run BEFORE the `!locked` early-return: doubles are valid pre-lock.
      for (const pu of result.ownPowerUps ?? []) {
        this.powerUpStore.record({
          id: `${pu.predictionId}:${pu.type}`,
          type: pu.type as PowerUpType,
          leagueId,
          targetPredictionId: pu.predictionId,
        });
      }
      // Reflect the hydrated power-up state immediately (this method returns
      // early below when the jornada isn't locked, skipping the later
      // markForCheck) so the double-or-nothing button flips to "active" without
      // needing a tap.
      this.cdr.markForCheck();
      if (!result.locked) {
        this.othersCards = [];
        this.othersMvp = [];
        this.othersScorer = [];
        this.othersAssister = [];
        return;
      }
      const myId = this.authStore.syncMe()?.id ?? '';
      const cards: RevealPick[] = [];
      const mvp: RevealPick[] = [];
      const scorer: RevealPick[] = [];
      const assister: RevealPick[] = [];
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
        else if (p.type === 'match_assister') assister.push(row);
      }
      this.othersCards = cards;
      this.othersMvp = mvp;
      this.othersScorer = scorer;
      this.othersAssister = assister;
      this.cdr.markForCheck();
    } catch {
      this.othersCards = [];
      this.othersMvp = [];
      this.othersScorer = [];
      this.othersAssister = [];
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
      case 'match_assister':
        return this.assisterPlayerName((payload as MatchAssisterPayload).playerId);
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
      this.haptics.success();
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
    // Club fixtures (PD/CL) carry a crest image; the World Cup keeps flag emojis
    // (crestUrl left undefined → the template renders the flag).
    const club = (m.competitionCode ?? 'WC') !== 'WC';
    return {
      id: m.id,
      matchday: m.matchday,
      stage: m.stage,
      competitionCode: m.competitionCode,
      // Keep the team id from the match itself even when the team store hasn't
      // loaded yet — the knockout tie-break block is gated on home/away team
      // ids, so dropping them here hides it on cold loads (deep links / push).
      homeTeam: home ? { id: home.id, code: home.code, name: home.name, crestUrl: club ? home.crestUrl : undefined } : { id: m.homeTeamId, code: '???' },
      awayTeam: away ? { id: away.id, code: away.code, name: away.name, crestUrl: club ? away.crestUrl : undefined } : { id: m.awayTeamId, code: '???' },
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      kickoffAt: m.kickoffAt,
      status: m.status,
      totalCards: m.totalCards,
      motmPlayerId: m.motmPlayerId,
      scorerPlayerIds: m.scorerPlayerIds,
      assisterPlayerIds: m.assisterPlayerIds,
    };
  }

  protected isFinishedOrLive(): boolean {
    return this.match?.status === 'finished' || this.match?.status === 'live';
  }

  protected isLockedYet(): boolean {
    // Per-jornada lock for club comps (PD/CL): the whole matchday locks once
    // any fixture in it kicks off, so a not-yet-started match in an already
    // started jornada must still read as locked — mirrors the backend
    // `PlacePredictionHandler`/`PredictionStartGate.matchdayStarted`. Returns
    // false for World Cup leagues, so WC keeps its own per-match lock below.
    if (this.rawMatch) {
      // Restrict siblings to the same competition: matchday keys (e.g. "MD2")
      // can collide across WC/PD/CL, so a global list would mix jornadas.
      const code = this.rawMatch.competitionCode ?? 'WC';
      const siblings = this.allMatches.filter((m) => (m.competitionCode ?? 'WC') === code);
      if (matchdayLocked(this.rawMatch.matchday, siblings, this.selectedLeague, new Date(), this.rawMatch.seasonId)) {
        return true;
      }
    }
    // Per-match kickoff lock (always — WC behaviour, unchanged).
    if (!this.match?.kickoffAt) return false;
    return serverTime(this.match.kickoffAt) <= Date.now();
  }

  protected kickoffLabel(): string {
    return this.match?.kickoffAt ? formatKickoff(this.match.kickoffAt, { long: true }) : '';
  }

  /**
   * Cuándo se cierra la predicción de ESTE partido. En LaLiga/Champions la
   * jornada entera se bloquea con el PRIMER partido de la jornada, así que el
   * aviso debe mostrar ese kickoff (no el de este partido). En el Mundial se
   * bloquea partido a partido → coincide con el kickoff propio.
   */
  protected lockDeadlineLabel(): string {
    const own = this.match?.kickoffAt;
    if (isWorldCup(this.selectedLeague)) {
      return own ? formatKickoff(own, { long: true }) : '';
    }
    const raw = this.rawMatch;
    if (!raw?.matchday) return own ? formatKickoff(own, { long: true }) : '';
    const code = raw.competitionCode ?? 'WC';
    const firstKickoff = this.allMatches
      .filter((m) => (m.competitionCode ?? 'WC') === code
        && m.matchday === raw.matchday
        && (raw.seasonId == null || m.seasonId === raw.seasonId)
        && !!m.kickoffAt)
      .map((m) => m.kickoffAt as string)
      .sort()
      .at(0);
    return formatKickoff(firstKickoff ?? own ?? '', { long: true });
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

  /** A team's players grouped into ordered position buckets (GK→DEF→MID→FWD). */
  protected groupedPlayers(players: Player[]): PositionGroup[] {
    return groupByPosition(players);
  }

  /** i18n label key for a position bucket, e.g. `predictions.positions.gk`. */
  protected positionLabelKey(bucket: PositionGroup['bucket']): string {
    return positionBucketLabelKey(bucket);
  }

  /** Per-goal goalscorer points for a position bucket in THIS league, or null. */
  protected scorerBucketPoints(bucket: PositionBucket): number | null {
    return this.scorerPointsByBucket[bucket] ?? null;
  }

  /** Players of the currently-selected team tab (home/away) in the pickers. */
  protected activeTabPlayers(picker: 'mvp' | 'scorer' | 'assister'): Player[] {
    return this.pickerTab[picker] === 'home' ? this.homePlayers : this.awayPlayers;
  }

  /** CSS classes for a team tab chip (active vs inactive). */
  protected teamTabClass(picker: 'mvp' | 'scorer' | 'assister', which: 'home' | 'away'): string {
    return this.pickerTab[picker] === which
      ? 'bg-sabios-gold/20 ring-2 ring-sabios-gold text-sabios-primary'
      : 'bg-sabios-bg ring-1 ring-black/5 text-sabios-muted active:scale-95';
  }

  /** Load this league's per-position goalscorer points (reactive to overrides). */
  private async fetchScorerRules(leagueId: string): Promise<void> {
    try {
      const rules = await this.apiClient.get<{ ruleKey: string; points: number }[]>(
        `/leagues/${leagueId}/scoring/rules`,
      );
      const map: Partial<Record<PositionBucket, number>> = {};
      for (const r of rules) {
        if (r.ruleKey === 'match_scorer_gk') map.GK = r.points;
        else if (r.ruleKey === 'match_scorer_def') map.DEF = r.points;
        else if (r.ruleKey === 'match_scorer_mid') map.MID = r.points;
        else if (r.ruleKey === 'match_scorer_fwd') map.FWD = r.points;
      }
      this.scorerPointsByBucket = map;
      this.cdr.markForCheck();
    } catch {
      this.scorerPointsByBucket = {};
    }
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
      this.myScorerPrediction = null;
      this.myAssisterPrediction = null;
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

    const assisterPred = predictions.find((p) =>
      p.leagueId === leagueId && p.type === 'match_assister' && p.targetId === matchId,
    );
    if (assisterPred) {
      const payload = parsePayload(assisterPred) as MatchAssisterPayload | null;
      this.myAssisterPrediction = payload;
      if (payload) this.selectedAssisterPlayerId = payload.playerId;
    } else {
      this.myAssisterPrediction = null;
    }
  }

  protected cardsRangeLabel(range: MatchCardsRange): string {
    switch (range) {
      case 'low': return 'Menos de 3';
      case 'medium': return 'Entre 3 y 5';
      case 'high': return 'Más de 5';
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
      this.haptics.success();
      await this.toast.show('Predicción guardada', 'success');
      // Collapse the range picker now the pick is committed (parity with the
      // MVP/scorer/assister sections).
      this.cardsOpen = false;
      this.cdr.markForCheck();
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
      this.haptics.success();
      await this.toast.show('Predicción guardada', 'success');
      // Collapse the (long) player list now the pick is committed.
      this.mvpOpen = false;
      this.cdr.markForCheck();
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
      this.haptics.success();
      await this.toast.show('Predicción guardada', 'success');
      // Collapse the (long) player list now the pick is committed.
      this.scorerOpen = false;
      this.cdr.markForCheck();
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

  protected async submitAssisterPrediction(): Promise<void> {
    if (!this.selectedLeagueId || !this.matchId || !this.selectedAssisterPlayerId) return;
    try {
      const command: PlacePrediction = {
        id: uuid(),
        leagueId: this.selectedLeagueId,
        type: 'match_assister',
        targetId: this.matchId,
        payloadJson: serializePayload(
          { matchId: this.matchId, playerId: this.selectedAssisterPlayerId } as MatchAssisterPayload,
          'match_assister',
        ),
        isJoker: false,
      };
      await this.loading.wrap(this.predictionApi.place(command), 'Guardando...');
      this.haptics.success();
      await this.toast.show('Predicción guardada', 'success');
      // Collapse the (long) player list now the pick is committed.
      this.assisterOpen = false;
      this.cdr.markForCheck();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected assisterPlayerName(playerId: string): string {
    const player = this.playerStore.syncById(playerId);
    return player?.name ?? 'Jugador desconocido';
  }

  /** Names of the match's actual assisters (admin-resolved), for display. */
  protected matchAssisterNames(): string[] {
    const ids = this.match?.assisterPlayerIds ?? [];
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

  /** "Jornada 7" (liga) o "Fase de grupos · J2" (torneo) para el banner. */
  protected bannerContextLabel(): string {
    if (!this.match) return '';
    return matchContextLabel({
      stage: this.match.stage,
      matchday: this.match.matchday?.toString(),
      competitionCode: this.match.competitionCode,
    });
  }

  /** Tap on the SabiCoins balance chip → open the Tienda (coin shop) tab. */
  protected async goToTienda(): Promise<void> {
    await this.router.navigate(['/home/tienda']);
  }

  // ---- Power-ups (SabiCoins) --------------------------------------------------

  /** True when the selected league has the coin economy enabled. */
  protected coinsOn(): boolean {
    return coinsEnabled(this.selectedLeague);
  }

  /**
   * Power-up action window: opens once the match has kicked off (picks locked)
   * and stays open until the result is final. Mirrors the backend
   * {@code PowerUpWindow} (window opens at lock; closes when scored — proxied
   * here by "not finished"). The lock flag is the FE mirror of the server lock.
   */
  protected powerUpWindowOpen(): boolean {
    return this.isLockedYet() && this.match?.status !== 'finished';
  }

  /**
   * Repick / sabotage / shield window: opens while the league has coins enabled
   * and THIS match has NOT yet kicked off. Mirrors the backend power-up deadline
   * (the match's own kickoff). Once the match starts the pick is frozen.
   */
  protected repickWindowOpen(): boolean {
    // Paying to change a pick only applies once the jornada has STARTED but this
    // match hasn't kicked off. While the jornada is still open, changes are free
    // (just re-submit) — mirrors canPaidPlace()'s window.
    return this.coinsOn() && this.isLockedYet() && !this.matchOwnKickoffPassed();
  }

  // ---- Power-up: repesca (paid place into a locked jornada) ------------------

  /** True for a club competition league (PD/CL) — where the whole jornada locks. */
  private isClubCompetition(): boolean {
    return (this.rawMatch?.competitionCode ?? 'WC') !== 'WC';
  }

  /** True once THIS match's own kickoff has passed (independent of the jornada lock). */
  private matchOwnKickoffPassed(): boolean {
    if (!this.match?.kickoffAt) return false;
    return serverTime(this.match.kickoffAt) <= Date.now();
  }

  /** True when the selected league's tier unlocks the given match-level type. */
  private tierUnlocks(type: 'match_exact' | 'match_cards' | 'match_mvp' | 'match_scorer' | 'match_assister'): boolean {
    // match_exact (resultado) is FREE; cards/mvp/scorer are PLATINUM-only —
    // mirrors the predict-page tier gating + the PLATINUM section guard here.
    if (type === 'match_exact') return true;
    return this.selectedLeague?.tier === 'platinum';
  }

  /**
   * Repesca window for a forgotten match-level pick: coins on, a club competition,
   * the jornada is LOCKED (free placement closed) BUT this match hasn't kicked off
   * yet, the league tier unlocks the type, and the user has NO pick of that type
   * for this match. Mirrors the backend `PaidPlaceAfterLockHandler` validations.
   */
  protected canPaidPlace(type: 'match_exact' | 'match_cards' | 'match_mvp' | 'match_scorer' | 'match_assister'): boolean {
    return this.coinsOn()
      && this.isClubCompetition()
      && this.isLockedYet()              // jornada locked (or this match already started — excluded next)
      && !this.matchOwnKickoffPassed()   // ...but THIS match is still upcoming
      && this.tierUnlocks(type)
      && this.match?.status !== 'finished'
      && !this.hasOwnPick(type);
  }

  /** True when the user already has a placed pick of {@code type} for this match. */
  private hasOwnPick(type: 'match_exact' | 'match_cards' | 'match_mvp' | 'match_scorer' | 'match_assister'): boolean {
    if (type === 'match_exact') return !!this.myPrediction;
    if (type === 'match_cards') return !!this.myCardsPrediction;
    if (type === 'match_mvp') return !!this.myMvpPrediction;
    if (type === 'match_scorer') return !!this.myScorerPrediction;
    return !!this.myAssisterPrediction;
  }

  /** Display cost for the repesca CTA (reuses the repick price). */
  protected readonly PAID_PLACE_COST = POWER_UP_COST.paid_place;

  /** Enter paid-place mode for a type (opens the picker; submit routes to repesca). */
  protected startPaidPlace(type: 'match_exact' | 'match_cards' | 'match_mvp' | 'match_scorer' | 'match_assister'): void {
    if (type === 'match_exact') { this.editHome = 0; this.editAway = 0; this.placingExact = true; }
    // Also expand the section so the picker is revealed — the repesca CTA can
    // now be tapped from the collapsed compact state, not just the open body.
    if (type === 'match_cards') { this.placingCards = true; this.cardsOpen = true; }
    if (type === 'match_mvp') { this.placingMvp = true; this.mvpOpen = true; }
    if (type === 'match_scorer') { this.placingScorer = true; this.scorerOpen = true; }
    if (type === 'match_assister') { this.placingAssister = true; this.assisterOpen = true; }
    this.cdr.markForCheck();
  }

  /**
   * Confirm a repesca: serialize the picked payload and call the paid-place API.
   * On success the refetch carries the new (locked) pick back so the section flips
   * from "place" to the placed view.
   */
  private async paidPlace(
    type: 'match_exact' | 'match_cards' | 'match_mvp' | 'match_scorer' | 'match_assister',
    payload: string,
  ): Promise<void> {
    const leagueId = this.selectedLeagueId;
    if (!leagueId || !this.matchId) return;
    const cost = POWER_UP_COST.paid_place;
    if (this.balance() < cost) {
      await this.notEnoughCoins();
      return;
    }
    const ok = await this.alert.confirm(
      this.transloco.translate('powerups.paidPlace.sheetTitle'),
      this.transloco.translate('powerups.paidPlace.confirm', { cost }),
      'sabios-alert-coin',
    );
    if (!ok) return;
    try {
      await this.loading.wrap(
        this.powerUpApi.paidPlace(leagueId, this.matchId, type, payload),
        this.transloco.translate('common.applying'),
      );
      await this.toast.show(this.transloco.translate('powerups.paidPlace.placed'), 'success', 3000, 'sabicoin');
      this.placingExact = this.placingCards = this.placingMvp = this.placingScorer = this.placingAssister = false;
      await this.fetchMatchInLeague(leagueId, this.matchId);
      this.cdr.markForCheck();
    } catch (err) {
      await this.handlePowerUpError(err, this.transloco.translate('powerups.paidPlace.sheetTitle'));
    }
  }

  /** Confirm a repesca for the match_exact (resultado) pick. */
  protected async paidPlaceExact(): Promise<void> {
    if (!this.matchId) return;
    const payload = serializePayload(
      { matchId: this.matchId, homeGoals: this.editHome, awayGoals: this.editAway } as MatchExactPayload,
      'match_exact',
    );
    await this.paidPlace('match_exact', payload);
  }

  /** Confirm a repesca for the match_cards pick. */
  protected async paidPlaceCards(): Promise<void> {
    if (!this.matchId || !this.selectedCardsRange) return;
    const payload = serializePayload(
      { matchId: this.matchId, range: this.selectedCardsRange } as MatchCardsPayload,
      'match_cards',
    );
    await this.paidPlace('match_cards', payload);
  }

  /** Confirm a repesca for the match_mvp pick. */
  protected async paidPlaceMvp(): Promise<void> {
    if (!this.matchId || !this.selectedMvpPlayerId) return;
    const payload = serializePayload(
      { matchId: this.matchId, playerId: this.selectedMvpPlayerId } as MatchMvpPayload,
      'match_mvp',
    );
    await this.paidPlace('match_mvp', payload);
  }

  /** Confirm a repesca for the match_scorer pick. */
  protected async paidPlaceScorer(): Promise<void> {
    if (!this.matchId || !this.selectedScorerPlayerId) return;
    const payload = serializePayload(
      { matchId: this.matchId, playerId: this.selectedScorerPlayerId } as MatchScorerPayload,
      'match_scorer',
    );
    await this.paidPlace('match_scorer', payload);
  }

  /** Confirm a repesca for the match_assister pick. */
  protected async paidPlaceAssister(): Promise<void> {
    if (!this.matchId || !this.selectedAssisterPlayerId) return;
    const payload = serializePayload(
      { matchId: this.matchId, playerId: this.selectedAssisterPlayerId } as MatchAssisterPayload,
      'match_assister',
    );
    await this.paidPlace('match_assister', payload);
  }

  /**
   * Show the pre-match "Quién pronosticó" roster (instead of the "Quién acertó"
   * reveal/locked-hint card) when the league has coins enabled and THIS match
   * hasn't kicked off / revealed yet. Non-coins leagues keep their original
   * "Quién acertó" card untouched.
   */
  protected showPredictorsPanel(): boolean {
    return this.coinsOn() && !this.isLockedYet() && !this.revealed;
  }

  /** Current SabiCoins balance (for the insufficient-coins pre-check). */
  private balance(): number {
    return this.walletStore.syncBalance();
  }

  /**
   * Sabotage a league-mate's match_exact pick: confirm cost, then prompt for the
   * new score, then spend. Only callable inside the power-up window.
   *
   * Strings are inline Spanish (this page renders i18n in the template via the
   * `*transloco="let t"` ref; TS code uses literal Spanish, matching the rest of
   * this file). New `powerups.*` keys live in es.ts + en.json for the template.
   */
  /**
   * Open the sabotage modal for a rival's match_exact pick. Pre-checks the
   * shield + balance before showing the score picker. Uses local modal state so
   * the user's own edit bindings (`editHome`/`editAway`) are never touched.
   */
  protected async openSabotageModal(p: MatchPredictionPick): Promise<void> {
    if (!this.selectedLeagueId || !this.matchId) return;
    if (p.shielded) {
      await this.toast.show('Esta predicción está protegida con un escudo.', 'info');
      return;
    }
    if (this.balance() < POWER_UP_COST.sabotage) {
      await this.notEnoughCoins();
      return;
    }
    this.sabotageTarget = p;
    this.sabotageHome = 0;
    this.sabotageAway = 0;
    this.sabotageOpen = true;
    this.cdr.markForCheck();
  }

  protected closeSabotageModal(): void {
    this.sabotageOpen = false;
    this.sabotageTarget = null;
    this.cdr.markForCheck();
  }

  /** Step a sabotage score field within [0, 9]. */
  protected bumpSabotage(side: 'home' | 'away', delta: number): void {
    if (side === 'home') {
      this.sabotageHome = Math.min(9, Math.max(0, this.sabotageHome + delta));
    } else {
      this.sabotageAway = Math.min(9, Math.max(0, this.sabotageAway + delta));
    }
    this.cdr.markForCheck();
  }

  /**
   * Label for the sabotage confirm button, minus the coin glyph + cost.
   * The `confirmCta` string ships the cost inline as a 🪙 emoji
   * (`Cambiar por 🪙{{cost}}`); we strip that tail so the template can render
   * the real SabiCoins SVG + numeric cost, matching every other cost button.
   */
  protected sabotageConfirmLabel(): string {
    const full = this.transloco.translate('powerups.sabotage.confirmCta', {
      cost: POWER_UP_COST.sabotage,
    });
    // Drop everything from the coin glyph onward (e.g. "🪙3"), trimming the gap.
    return full.replace(/\s*🪙.*$/u, '').trim();
  }

  /** Confirm the sabotage: spend coins, refetch, then close the modal. */
  protected async confirmSabotage(event?: Event): Promise<void> {
    const leagueId = this.selectedLeagueId;
    const target = this.sabotageTarget;
    if (!leagueId || !this.matchId || !target) return;
    const cost = POWER_UP_COST.sabotage;
    // Capture the button before the modal closes, for the coin-fly feedback.
    const anchor = event?.currentTarget as HTMLElement | undefined;
    const payload = serializePayload(
      { matchId: this.matchId, homeGoals: this.sabotageHome, awayGoals: this.sabotageAway } as MatchExactPayload,
      'match_exact',
    );
    try {
      await this.loading.wrap(
        this.powerUpApi.spendSabotage(leagueId, target.userId, target.predictionId, payload),
        'Aplicando...',
      );
      coinFly(anchor);
      await this.toast.show(this.transloco.translate('powerups.spentToast', { cost }), 'success', 3000, 'sabicoin');
      this.closeSabotageModal();
      await this.fetchMatchInLeague(leagueId, this.matchId);
    } catch (err) {
      await this.handlePowerUpError(err, 'Cambiar su predicción');
    }
  }

  /** Activate a shield on the user's own match_exact pick. */
  protected async shieldMyPick(event?: Event): Promise<void> {
    const leagueId = this.selectedLeagueId;
    if (!leagueId || !this.myPrediction) return;
    const cost = POWER_UP_COST.shield;
    if (this.balance() < cost) {
      await this.notEnoughCoins();
      return;
    }
    const anchor = event?.currentTarget as HTMLElement | undefined;
    const ok = await this.alert.confirm('Proteger predicción',
      this.transloco.translate('powerups.shield.confirm', { cost }), 'sabios-alert-coin');
    if (!ok) return;
    try {
      await this.loading.wrap(
        this.powerUpApi.activateShield(leagueId, this.myPrediction.id),
        'Aplicando...',
      );
      coinFly(anchor);
      await this.toast.show('Escudo activado 🛡️', 'success');
      // Refresh the per-match roster so the owner's shield badge flips to active.
      if (this.matchId) await this.fetchMatchInLeague(leagueId, this.matchId);
    } catch (err) {
      await this.handlePowerUpError(err, 'Proteger predicción');
    }
  }

  /** Repick the user's own MVP after the jornada started (paid, bypasses lock). */
  /**
   * Enter paid-repick mode for an EXISTING pick after the jornada locked (match
   * still upcoming): open the picker seeded with the current player so any new
   * selection routes to the paid repick flow.
   */
  protected startRepick(type: 'match_mvp' | 'match_scorer' | 'match_assister'): void {
    if (type === 'match_mvp') {
      this.repickingMvp = true;
      this.mvpOpen = true;
      this.selectedMvpPlayerId = this.myMvpPrediction?.playerId ?? '';
    } else if (type === 'match_scorer') {
      this.repickingScorer = true;
      this.scorerOpen = true;
      this.selectedScorerPlayerId = this.myScorerPrediction?.playerId ?? '';
    } else {
      this.repickingAssister = true;
      this.assisterOpen = true;
      this.selectedAssisterPlayerId = this.myAssisterPrediction?.playerId ?? '';
    }
    this.cdr.markForCheck();
  }

  protected async repickMvp(): Promise<void> {
    if (!this.selectedMvpPlayerId) {
      await this.toast.show('Elige un jugador primero.', 'info');
      return;
    }
    const payload = serializePayload(
      { matchId: this.matchId, playerId: this.selectedMvpPlayerId } as MatchMvpPayload,
      'match_mvp',
    );
    await this.repick('match_mvp', payload);
  }

  /** Repick the user's own goalscorer after the jornada started (paid). */
  protected async repickScorer(): Promise<void> {
    if (!this.selectedScorerPlayerId) {
      await this.toast.show('Elige un jugador primero.', 'info');
      return;
    }
    const payload = serializePayload(
      { matchId: this.matchId, playerId: this.selectedScorerPlayerId } as MatchScorerPayload,
      'match_scorer',
    );
    await this.repick('match_scorer', payload);
  }

  /** Repick the user's own assister after the jornada started (paid). */
  protected async repickAssister(): Promise<void> {
    if (!this.selectedAssisterPlayerId) {
      await this.toast.show('Elige un jugador primero.', 'info');
      return;
    }
    const payload = serializePayload(
      { matchId: this.matchId, playerId: this.selectedAssisterPlayerId } as MatchAssisterPayload,
      'match_assister',
    );
    await this.repick('match_assister', payload);
  }

  private async repick(type: 'match_mvp' | 'match_scorer' | 'match_assister', payload: string): Promise<void> {
    const leagueId = this.selectedLeagueId;
    if (!leagueId || !this.matchId) return;
    const own = this.predictionApi.syncByLeague(leagueId).find(
      (p) => p.type === type && p.targetId === this.matchId,
    );
    if (!own) {
      await this.toast.show('No tienes una predicción que cambiar.', 'info');
      return;
    }
    const cost = POWER_UP_COST.repick;
    if (this.balance() < cost) {
      await this.notEnoughCoins();
      return;
    }
    const ok = await this.alert.confirm('Cambiar mi predicción',
      this.transloco.translate('powerups.repick.confirm', { cost }), 'sabios-alert-coin');
    if (!ok) return;
    try {
      await this.loading.wrap(
        this.powerUpApi.repick(leagueId, own.id, payload),
        'Aplicando...',
      );
      // Salir del modo repick y plegar la sección — igual que el guardado
      // gratis. Sin esto el picker quedaba abierto y un segundo tap volvía
      // a ofrecer el pago.
      this.haptics.success();
      if (type === 'match_mvp') { this.repickingMvp = false; this.mvpOpen = false; }
      if (type === 'match_scorer') { this.repickingScorer = false; this.scorerOpen = false; }
      if (type === 'match_assister') { this.repickingAssister = false; this.assisterOpen = false; }
      this.cdr.markForCheck();
      await this.toast.show(this.transloco.translate('powerups.spentToast', { cost }), 'success', 3000, 'sabicoin');
    } catch (err) {
      await this.handlePowerUpError(err, 'Cambiar mi predicción');
    }
  }

  // ---- Power-up: doble-o-nada (stake on own match prop) ----------------------

  /**
   * The caller's own prediction id for one of the sta"kable" match props
   * (match_mvp / match_cards / match_scorer) in the selected league, or null.
   */
  private ownMatchPropId(type: 'match_mvp' | 'match_cards' | 'match_scorer' | 'match_assister'): string | null {
    const leagueId = this.selectedLeagueId;
    if (!leagueId || !this.matchId) return null;
    const own = this.predictionApi.syncByLeague(leagueId).find(
      (p) => p.type === type && p.targetId === this.matchId,
    );
    return own?.id ?? null;
  }

  /** True if the user already staked a double-or-nothing on this match-prop pick (this session). */
  protected hasDoubledProp(type: 'match_mvp' | 'match_cards' | 'match_scorer' | 'match_assister'): boolean {
    const id = this.ownMatchPropId(type);
    return !!id && this.powerUpStore.hasDoubledOrNothing(id);
  }

  /** Whether the double-or-nothing window is open (coins on + match not kicked off). */
  protected doubleWindowOpen(): boolean {
    return this.coinsOn() && !this.isLockedYet();
  }

  /** Stake a double-or-nothing on one of the user's own match props. */
  protected async doubleOrNothing(
    type: 'match_mvp' | 'match_cards' | 'match_scorer' | 'match_assister',
    event?: Event,
  ): Promise<void> {
    const leagueId = this.selectedLeagueId;
    if (!leagueId) return;
    const predictionId = this.ownMatchPropId(type);
    if (!predictionId) {
      await this.toast.show(this.transloco.translate('powerups.doubleOrNothing.pickFirst'), 'info');
      return;
    }
    const cost = POWER_UP_COST.double_or_nothing;
    if (this.balance() < cost) {
      await this.notEnoughCoins();
      return;
    }
    const anchor = event?.currentTarget as HTMLElement | undefined;
    const ok = await this.alert.confirm(
      this.transloco.translate('powerups.doubleOrNothing.sheetTitle'),
      this.transloco.translate('powerups.doubleOrNothing.confirm', { cost }),
      'sabios-alert-coin',
    );
    if (!ok) return;
    try {
      await this.loading.wrap(
        this.powerUpApi.doubleOrNothing(leagueId, predictionId),
        'Aplicando...',
      );
      coinFly(anchor);
      await this.toast.show(this.transloco.translate('powerups.doubleOrNothing.active'), 'success');
      // Refresh the roster + flip the OnPush view so the "activo" badge replaces
      // the CTA immediately, without needing to close & reopen the sheet.
      if (this.matchId) await this.fetchMatchInLeague(leagueId, this.matchId);
      this.cdr.markForCheck();
    } catch (err) {
      await this.handlePowerUpError(err, this.transloco.translate('powerups.doubleOrNothing.sheetTitle'));
    }
  }

  // ---- Power-up: espía (reveal one rival's pick) -----------------------------

  /** Spy a single rival's match_exact pick: pay coins → that pick reveals to you. */
  protected async spyRival(p: MatchPredictionPick, event?: Event): Promise<void> {
    const leagueId = this.selectedLeagueId;
    if (!leagueId || !this.matchId) return;
    if (p.spiedByMe) return; // already revealed for this actor
    const cost = POWER_UP_COST.spy;
    if (this.balance() < cost) {
      await this.notEnoughCoins();
      return;
    }
    const anchor = event?.currentTarget as HTMLElement | undefined;
    const ok = await this.alert.confirm(
      this.transloco.translate('powerups.spy.sheetTitle'),
      this.transloco.translate('powerups.spy.confirm', { name: p.displayName, cost }),
      'sabios-alert-coin',
    );
    if (!ok) return;
    try {
      await this.loading.wrap(
        this.powerUpApi.spy(leagueId, p.userId, p.predictionId),
        'Aplicando...',
      );
      coinFly(anchor);
      await this.toast.show(this.transloco.translate('powerups.spy.revealed'), 'success');
      // Refetch the roster so the rival row now carries spiedByMe + the score.
      await this.fetchMatchInLeague(leagueId, this.matchId);
    } catch (err) {
      await this.handlePowerUpError(err, this.transloco.translate('powerups.spy.sheetTitle'));
    }
  }

  /** Insufficient-coins alert with a shortcut to the shop. */
  private async notEnoughCoins(): Promise<void> {
    await this.alert.show({
      header: 'SabiCoins insuficientes',
      message: 'No tienes suficientes SabiCoins para esta acción.',
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        { text: 'Conseguir más', handler: () => { void this.router.navigate(['/home/tienda']); } },
      ],
    });
  }

  /**
   * Map a backend power-up error to a friendly toast/alert. Known `code`s get a
   * tailored message; insufficient-coins reuses the Tienda shortcut; anything
   * else falls back to the raw backend message.
   */
  private async handlePowerUpError(err: unknown, header: string): Promise<void> {
    if (isNetworkError(err)) return; // ApiClient already shows the offline modal
    const code = this.powerUpErrorCode(err);
    switch (code) {
      case 'POWERUP_VICTIM_SHIELDED':
        await this.toast.show(this.transloco.translate('powerups.errors.victimShielded'), 'info');
        return;
      case 'POWERUP_ALREADY_SABOTAGED':
        await this.toast.show(this.transloco.translate('powerups.errors.alreadySabotaged'), 'info');
        return;
      case 'POWERUP_WINDOW_CLOSED':
        await this.toast.show(this.transloco.translate('powerups.errors.windowClosed'), 'info');
        return;
      case 'POWERUP_ALREADY_SPIED':
        await this.toast.show(this.transloco.translate('powerups.errors.alreadySpied'), 'info');
        return;
      case 'POWERUP_ALREADY_DOUBLED':
        await this.toast.show(this.transloco.translate('powerups.errors.alreadyDoubled'), 'info');
        return;
      case 'POWERUP_ALREADY_PLACED':
        await this.toast.show(this.transloco.translate('powerups.errors.alreadyPlaced'), 'info');
        return;
      case 'POWERUP_JORNADA_NOT_LOCKED':
        await this.toast.show(this.transloco.translate('powerups.errors.jornadaNotLocked'), 'info');
        return;
      case 'POWERUP_NOT_CLUB_COMPETITION':
        await this.toast.show(this.transloco.translate('powerups.errors.notClubCompetition'), 'info');
        return;
      case 'POWERUP_INVALID_PAYLOAD':
        await this.toast.show(this.transloco.translate('powerups.errors.invalidPayload'), 'info');
        return;
      case 'INSUFFICIENT_COINS':
      case 'POWERUP_INSUFFICIENT_COINS':
        await this.notEnoughCoins();
        return;
      default:
        await this.alert.show({ header, message: defaultError(err), buttons: ['OK'] });
    }
  }

  /** Extracts the first structured backend error code, if any. */
  private powerUpErrorCode(err: unknown): string | null {
    if (isHttpBusErrorResponse(err)) {
      const first = err.error.errors[0];
      if (first?.code) return first.code;
      // Some insufficient-coins errors carry the marker in the message only.
      if (/insufficient|insuficiente/i.test(first?.message ?? '')) return 'INSUFFICIENT_COINS';
    }
    return null;
  }
}
