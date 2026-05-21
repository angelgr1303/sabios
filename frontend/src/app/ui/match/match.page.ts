import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { TeamBadgeComponent } from '@app/ui/shared/components/team-badge.component';
import { LockedTagComponent } from '@app/ui/shared/components/locked-tag.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { defer } from '@domain/function/promise.helper';
import { MatchApi } from '@domain/service/api/match.api';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { TeamStore } from '@domain/store/team.store';
import { Match } from '@domain/model/match.model';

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
interface PredictionLike { home?: number; away?: number; points?: number | null }
interface OtherUserPrediction {
  userId: string;
  displayName: string;
  leagueName?: string;
  homeGoals?: number;
  awayGoals?: number;
  points?: number | null;
}

/**
 * Match-detail page. Shows scoreboard + status, the current user's own
 * `match_exact` prediction for this fixture, and (once the lock has passed)
 * everyone-else's picks across leagues the current user shares.
 */
@Component({
  selector: 'app-match-detail-page',
  standalone: true,
  imports: [
    CommonModule, IonicModule,
    TeamBadgeComponent, LockedTagComponent, EmptyStateComponent,
    AppFooterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button defaultHref="/home/matches"></ion-back-button></ion-buttons>
        <ion-title>Partido</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (match) {
        <div class="px-4 py-8 text-white text-center sabios-banner">
          <p class="text-xs uppercase tracking-wider opacity-80">{{ match.stage || 'Fase de grupos' }}</p>

          <div class="flex items-center justify-around mt-4 gap-3">
            <div class="flex-1 flex flex-col items-center gap-2">
              @if (match.homeTeam?.crestUrl) {
                <img [src]="match.homeTeam!.crestUrl" alt="" class="w-16 h-16 object-contain" />
              } @else {
                <div class="w-16 h-16 rounded-md bg-white/10 flex items-center justify-center text-xl font-bold">
                  {{ (match.homeTeam?.code || '???').slice(0, 3) }}
                </div>
              }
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
              @if (match.awayTeam?.crestUrl) {
                <img [src]="match.awayTeam!.crestUrl" alt="" class="w-16 h-16 object-contain" />
              } @else {
                <div class="w-16 h-16 rounded-md bg-white/10 flex items-center justify-center text-xl font-bold">
                  {{ (match.awayTeam?.code || '???').slice(0, 3) }}
                </div>
              }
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

        <!-- My prediction -->
        <div class="px-4 mt-4">
          <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mb-2">Tu predicción</h2>
          @if (myPrediction) {
            <div class="sabios-card px-4 py-3 flex items-center justify-between">
              <span class="font-semibold text-sabios-primary">
                {{ myPrediction.home ?? 0 }} - {{ myPrediction.away ?? 0 }}
              </span>
              @if (myPrediction.points !== null && myPrediction.points !== undefined) {
                <span class="sabios-points-pill">+{{ myPrediction.points }} pts</span>
              } @else {
                <app-locked-tag label="Pendiente"></app-locked-tag>
              }
            </div>
          } @else {
            <div class="sabios-card px-4 py-4 text-sabios-muted text-sm text-center">
              No registraste predicción para este partido.
            </div>
          }
        </div>

        <!-- Who got it right (post-lock only) -->
        <div class="px-4 mt-6">
          <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mb-2">Quién acertó</h2>
          @if (!isLockedYet()) {
            <div class="sabios-card px-4 py-4 text-sabios-muted text-sm text-center flex items-center justify-center gap-2">
              <ion-icon name="lock-closed-outline"></ion-icon>
              Se desbloquea al inicio del partido
            </div>
          } @else if (othersPredictions.length === 0) {
            <app-empty-state
              icon="people-outline"
              title="Sin predicciones"
              subtitle="Nadie de tus ligas predijo este partido.">
            </app-empty-state>
          } @else {
            <ion-list inset="true" class="sabios-card">
              @for (p of othersPredictions; track p.userId) {
                <ion-item lines="full">
                  <ion-label>
                    <h3 class="font-semibold">{{ p.displayName }}</h3>
                    @if (p.leagueName) { <p class="text-xs text-sabios-muted">{{ p.leagueName }}</p> }
                  </ion-label>
                  <div slot="end" class="font-semibold text-sabios-primary">
                    {{ p.homeGoals ?? 0 }} - {{ p.awayGoals ?? 0 }}
                  </div>
                </ion-item>
              }
            </ion-list>
          }
        </div>

        <div class="h-24"></div>
      } @else {
        <div class="px-4 pt-8">
          <ion-skeleton-text animated="true" style="width: 100%; height: 220px; border-radius: 16px;"></ion-skeleton-text>
        </div>
      }
    </ion-content>
    <app-footer active="matches"></app-footer>
  `,
})
export class MatchDetailPage extends BasePage implements OnInit {
  private readonly matchApi = inject(MatchApi);
  private readonly tournamentApi = inject(TournamentApi);
  private readonly teamStore = inject(TeamStore);

  public matchId: string | null = null;
  public match: MatchLike | null = null;
  public myPrediction: PredictionLike | null = null;
  public othersPredictions: OtherUserPrediction[] = [];

  public ngOnInit(): void {
    this.matchId = this.paramOrNull('id');
    if (!this.matchId) return;
    const id = this.matchId;
    this.subscribe(this.matchApi.byId$(id), (m) => {
      if (m) {
        this.match = this.enrich(m);
      }
    });
    defer(async () => {
      try {
        await this.tournamentApi.fetchTeams();
        await this.matchApi.fetchById(id);
      } catch {
        // Silent: the store will retry on next mount.
      }
    });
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
