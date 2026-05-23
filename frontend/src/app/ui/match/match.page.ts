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
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';
import { uuid } from '@domain/function/uuid.helper';
import { MatchApi } from '@domain/service/api/match.api';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { PredictionApi } from '@domain/service/api/prediction.api';
import { TeamStore } from '@domain/store/team.store';
import { Match } from '@domain/model/match.model';
import { League } from '@domain/model/league.model';
import {
  Prediction, MatchExactPayload, MatchPredictionPick,
  parsePayload, serializePayload,
} from '@domain/model/prediction.model';
import { PlacePrediction } from '@domain/command/prediction.command';

type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';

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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Partido" backHref="/home/matches" [transparent]="true"></app-sabios-header>
    <ion-content [fullscreen]="true">
      @if (match) {
        <div class="px-4 pt-20 pb-8 text-white text-center sabios-banner">
          <p class="text-xs uppercase tracking-wider opacity-80">{{ match.stage || 'Fase de grupos' }}</p>

          <div class="flex items-center justify-around mt-4 gap-3">
            <div class="flex-1 flex flex-col items-center gap-2">
              <span class="text-6xl leading-none">{{ (match.homeTeam?.code || '') | flag }}</span>
              <div class="font-semibold">{{ match.homeTeam?.code }}</div>
            </div>

            <div class="text-5xl font-extrabold leading-none">
              @if (isFinishedOrLive()) {
                {{ match.homeGoals ?? 0 }} : {{ match.awayGoals ?? 0 }}
              } @else {
                vs
              }
            </div>

            <div class="flex-1 flex flex-col items-center gap-2">
              <span class="text-6xl leading-none">{{ (match.awayTeam?.code || '') | flag }}</span>
              <div class="font-semibold">{{ match.awayTeam?.code }}</div>
            </div>
          </div>

          <div class="mt-4 text-sm opacity-90">
            @if (match.status === 'live') {
              <span class="px-2 py-1 rounded-full bg-sabios-danger font-semibold uppercase tracking-wider text-xs">En vivo</span>
            } @else if (match.status === 'finished') {
              <span>Finalizado</span>
            } @else {
              <span>{{ kickoffLabel() }}</span>
            }
          </div>
        </div>

        <!-- League pill strip -->
        @if (leagues.length === 0) {
          <div class="px-4 mt-4">
            <div class="sabios-card px-4 py-5 text-center text-sabios-muted text-sm">
              Únete o crea una liga para predecir.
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

        <!-- My prediction (league-scoped) — always visually ACTIVE so it
             never blends with the disabled "Quién acertó" lock card. -->
        @if (selectedLeagueId) {
          <div class="px-4 mt-3">
            <h2 class="text-[11px] font-extrabold uppercase tracking-[0.18em] mb-2
                       inline-flex items-center gap-2 text-sabios-primary">
              <span class="text-sabios-accent">⭐</span>
              Tu predicción
            </h2>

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
            } @else if (editing || (!myPrediction && !isLockedYet())) {
              <div class="bg-white rounded-2xl ring-2 ring-sabios-accent/70 shadow-sabios-glow
                          px-4 py-5">
                <p class="text-center text-sm font-bold text-sabios-primary mb-3">
                  Acierta el marcador exacto para llevarte
                  <span class="text-sabios-accent">5 puntos</span>.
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
                <div class="mt-4 flex items-center gap-2">
                  @if (editing && myPrediction) {
                    <button
                      type="button"
                      (click)="cancelEdit()"
                      class="flex-1 py-2.5 rounded-xl bg-sabios-bg text-sabios-primary font-semibold
                             hover:brightness-95 active:scale-[0.98] transition-all">
                      Cancelar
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
                    Guardar
                  </button>
                </div>
              </div>
            } @else {
              <div class="bg-white rounded-2xl ring-1 ring-black/5 px-4 py-4
                          text-sabios-muted text-sm text-center">
                No predijiste este partido.
              </div>
            }
          </div>
        }

        <!-- Who got it right (post-lock only, league-scoped) -->
        @if (selectedLeagueId) {
          <div class="px-4 mt-6">
            <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mb-2">
              Quién acertó
            </h2>
            @if (!isLockedYet()) {
              <div class="sabios-card px-4 py-4 text-sabios-muted text-sm text-center flex items-center justify-center gap-2">
                <ion-icon name="lock-closed-outline"></ion-icon>
                Se desbloquea al inicio del partido
              </div>
            } @else if (othersPredictions.length === 0) {
              <app-empty-state
                icon="people-outline"
                title="Sin predicciones"
                subtitle="Nadie de esta liga predijo este partido.">
              </app-empty-state>
            } @else {
              <ion-list inset="true" class="sabios-card">
                @for (p of othersPredictions; track p.userId) {
                  <ion-item lines="full">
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
                        <p class="text-xs text-sabios-accent font-bold uppercase tracking-wider">Joker ×2</p>
                      }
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

        <div class="h-24"></div>
      } @else {
        <div class="px-4 pt-8">
          <ion-skeleton-text animated="true" style="width: 100%; height: 220px; border-radius: 16px;"></ion-skeleton-text>
        </div>
      }
    </ion-content>
    <app-footer active="matches"></app-footer>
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
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
  `],
})
export class MatchDetailPage extends BasePage implements OnInit {
  private readonly matchApi = inject(MatchApi);
  private readonly tournamentApi = inject(TournamentApi);
  private readonly teamStore = inject(TeamStore);
  private readonly leagueApi = inject(LeagueApi);
  private readonly predictionApi = inject(PredictionApi);

  public matchId: string | null = null;
  public match: MatchLike | null = null;

  /** All leagues the user is a member of (pill strip source). */
  public leagues: League[] = [];
  public selectedLeagueId: string | null = null;

  /** User's own match_exact prediction for the currently selected league. */
  public myPrediction:
    | { id: string; homeGoals: number; awayGoals: number; pointsAwarded: number; isJoker: boolean }
    | null = null;

  /** Everyone-else's picks in the selected league (post-lock only). */
  public othersPredictions: MatchPredictionPick[] = [];

  /** Inline-edit state. */
  public editing = false;
  public editHome: number | null = null;
  public editAway: number | null = null;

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
    const queryLeague = this.route.snapshot.queryParamMap.get('leagueId');
    if (queryLeague) this.selectedLeagueId = queryLeague;

    this.subscribe(this.matchApi.byId$(id), (m) => {
      if (m) this.match = this.enrich(m);
    });
    this.subscribe(this.leagueApi.all$(), (ls) => {
      this.leagues = ls;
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
    });

    defer(async () => {
      try {
        await Promise.all([
          this.tournamentApi.fetchTeams(),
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
    // Re-derive "my prediction" from the current store snapshot for the new
    // league scope. The async `predictions$` subscription only fires when
    // state changes — but the store is keyed by prediction id, so if this
    // league's predictions are already cached (from a prior fetch or an
    // IndexedDB rehydrate) `saveAll` is a no-op and the subscription never
    // re-fires. Without this synchronous recompute the page would show
    // "you haven't predicted" even when the user DID predict in this league.
    this.recomputeMyPrediction(this.predictionApi.syncByLeague(leagueId));
    this.reloadLeagueData();
  }

  /** Fetch predictions + match-in-league picks for the selected league. */
  private reloadLeagueData(): void {
    const leagueId = this.selectedLeagueId;
    const matchId = this.matchId;
    if (!leagueId || !matchId) return;
    defer(async () => {
      try {
        await Promise.all([
          this.predictionApi.fetchForLeague(leagueId),
          this.fetchMatchInLeague(leagueId, matchId),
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
  }

  protected get myHomeGoals(): number {
    return this.myPrediction?.homeGoals ?? 0;
  }

  protected get myAwayGoals(): number {
    return this.myPrediction?.awayGoals ?? 0;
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
    return this.editHome !== null && this.editAway !== null
        && Number(this.editHome) >= 0 && Number(this.editAway) >= 0;
  }

  protected async submitPrediction(): Promise<void> {
    if (!this.selectedLeagueId || !this.matchId) return;
    if (!this.isReadyToSubmit()) {
      await this.toast.show('Introduce el marcador', 'info');
      return;
    }
    const home = Number(this.editHome);
    const away = Number(this.editAway);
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
      await this.toast.show('Predicción guardada', 'success');
      this.editing = false;
      this.editHome = null;
      this.editAway = null;
      // fetchForLeague inside `place` already refreshed the store, so
      // recomputeMyPrediction will fire via the subscription.
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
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
      homeTeam: home ? { id: home.id, code: home.code, name: home.name, crestUrl: home.crestUrl } : { code: '???' },
      awayTeam: away ? { id: away.id, code: away.code, name: away.name, crestUrl: away.crestUrl } : { code: '???' },
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      kickoffAt: m.kickoffAt,
      status: m.status,
    };
  }

  protected isFinishedOrLive(): boolean {
    return this.match?.status === 'finished' || this.match?.status === 'live';
  }

  protected isLockedYet(): boolean {
    if (!this.match?.kickoffAt) return false;
    return new Date(this.match.kickoffAt).getTime() <= Date.now();
  }

  protected kickoffLabel(): string {
    if (!this.match?.kickoffAt) return '';
    return new Date(this.match.kickoffAt).toLocaleString('es-ES', {
      weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit',
    });
  }
}
