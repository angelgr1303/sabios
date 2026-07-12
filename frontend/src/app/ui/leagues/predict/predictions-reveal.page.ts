import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { AvatarComponent } from '@app/ui/shared/components/avatar.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { FlagPipe } from '@app/ui/shared/components/flag.pipe';
import { TeamNamePipe } from '@app/ui/shared/components/team-name.pipe';
import { defer } from '@domain/function/promise.helper';

import { TournamentApi } from '@domain/service/api/tournament.api';
import { PredictionApi } from '@domain/service/api/prediction.api';
import { Team } from '@domain/model/team.model';
import { Player } from '@domain/model/player.model';
import { PredictionType, TournamentPredictionPick } from '@domain/model/prediction.model';
import { describePick, DescribedPick } from '@domain/function/prediction-describe';

/** A member row ready to render: identity + their decoded pick. */
interface RevealRow {
  userId: string;
  displayName: string;
  isJoker: boolean;
  pointsAwarded: number;
  /** True once this slot has been resolved/scored (shows points even when 0). */
  scored: boolean;
  pick: DescribedPick;
}

const TITLES: Record<string, { emoji: string; label: string }> = {
  tournament_winner: { emoji: '🏆', label: 'Ganador del Mundial' },
  top_scorer:        { emoji: '⚽', label: 'Pichichi' },
  final_matchup:     { emoji: '🥊', label: 'Finalistas' },
  top_scorer_team:   { emoji: '🎯', label: 'Selección del Pichichi' },
  mvp:               { emoji: '🥇', label: 'Balón de Oro' },
  golden_glove:      { emoji: '🧤', label: 'Mejor portero' },
  best_young_player: { emoji: '🚀', label: 'Mejor jugador joven' },
  top_assister:      { emoji: '⚡', label: 'Máximo asistente' },
  semifinalists:     { emoji: '🏟️', label: 'Semifinalistas' },
  third_place:       { emoji: '🥉', label: 'Tercer lugar' },
  silver_ball:       { emoji: '🥈', label: 'Balón de Plata' },
  final_score:       { emoji: '🏅', label: 'Resultado de la final' },
  group_winner:      { emoji: '🥇', label: '1º y 2º del grupo' },
  group_third:       { emoji: '🥉', label: '3º del grupo' },
  league_winner:     { emoji: '🏆', label: 'Ganador de la liga' },
  league_runner_up:  { emoji: '🥈', label: 'Segundo clasificado' },
  league_third:      { emoji: '🥉', label: 'Tercer clasificado' },
  league_europa:     { emoji: '🌟', label: 'Europa League' },
  league_conference: { emoji: '✨', label: 'Conference League' },
  league_relegation: { emoji: '⬇️', label: 'Descenso' },
  coach_sacked:      { emoji: '🧨', label: 'Primer destituido' },
  month_mvp:         { emoji: '📅', label: 'MVP del mes' },
};

/**
 * Read-only reveal of every league member's pick for a tournament-wide or
 * per-group prediction. Reached from the predictions segment once the
 * tournament has kicked off (bets are locked). Mirrors the per-match
 * "Quién acertó" reveal but for globals / groups.
 */
@Component({
  selector: 'app-predictions-reveal-page',
  standalone: true,
  imports: [
    CommonModule, IonicModule,
    SabiosHeaderComponent, AppFooterComponent, AvatarComponent, EmptyStateComponent, FlagPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header
      title=""
      [backHref]="leagueId ? ('/leagues/' + leagueId) : '/home/leagues'"
      [transparent]="true">
    </app-sabios-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <!-- Hero band -->
      <div class="relative overflow-hidden bg-sabios-hero text-white px-6 pb-8"
           style="padding-top: calc(env(safe-area-inset-top) + 4.25rem);">
        <div class="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-sabios-accent/25 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-20 -left-16 w-56 h-56 rounded-full bg-blue-500/20 blur-[50px] pointer-events-none"></div>

        <div class="relative flex items-center gap-4">
          <div class="w-16 h-16 rounded-2xl bg-sabios-glass ring-1 ring-white/15 backdrop-blur-md
                      flex items-center justify-center text-3xl shadow-sabios-card">
            {{ heroEmoji() }}
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-[11px] uppercase tracking-[0.18em] text-sabios-accent font-bold">
              Predicciones de la liga
            </p>
            <h1 class="font-display text-2xl font-extrabold tracking-tight truncate">{{ heroTitle() }}</h1>
            <p class="text-xs text-white/70 mt-0.5">Predicciones bloqueadas · esto es lo que eligió cada uno</p>
          </div>
        </div>
      </div>

      <div class="px-3 pb-8 -mt-3 relative z-10">
        @if (loadingRows) {
          <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden mt-4"
               aria-hidden="true">
            @for (s of [0, 1, 2, 3]; track s) {
              <div class="flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0">
                <div class="sb-skeleton w-10 h-10 rounded-full"></div>
                <div class="flex-1 min-w-0 flex flex-col gap-2">
                  <div class="sb-skeleton h-3.5 w-28"></div>
                  <div class="sb-skeleton h-3 w-44"></div>
                </div>
              </div>
            }
          </div>
        } @else if (rows.length === 0) {
          <div class="rounded-3xl bg-white shadow-sabios-card mt-4 ring-1 ring-black/5 overflow-hidden">
            <app-empty-state
              icon="people-outline"
              title="Nadie ha hecho esta predicción"
              subtitle="Ningún miembro de tu liga apostó por esto antes del bloqueo.">
            </app-empty-state>
          </div>
        } @else {
          <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden mt-4">
            @for (r of rows; track r.userId) {
              <div class="flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0">
                <app-avatar [displayName]="r.displayName" [userId]="r.userId" [size]="40"></app-avatar>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2">
                    <h3 class="font-bold text-sabios-primary truncate">{{ r.displayName }}</h3>
                    @if (r.isJoker) {
                      <span class="text-[10px] uppercase tracking-wider font-extrabold text-sabios-accent">★ Joker</span>
                    }
                  </div>
                  <p class="text-sm text-sabios-primary font-semibold flex items-center gap-x-2.5 gap-y-0.5 flex-wrap mt-0.5">
                    @for (part of r.pick.parts; track $index) {
                      <span class="inline-flex items-center gap-1">
                        @if (part.crestUrl) {
                          <img [src]="part.crestUrl" alt="" class="w-4 h-4 object-contain" />
                        } @else if (part.flag) {
                          <span class="text-base leading-none">{{ part.flag | flag }}</span>
                        }
                        <span>{{ part.label }}</span>
                      </span>
                    }
                  </p>
                </div>
                @if (r.scored) {
                  @if (r.pointsAwarded > 0) {
                    <span class="shrink-0 px-2 py-0.5 rounded-full bg-sabios-gold text-sabios-primary
                                 text-xs font-extrabold">+{{ r.pointsAwarded }}</span>
                  } @else {
                    <span class="shrink-0 px-2 py-0.5 rounded-full bg-slate-100 text-sabios-muted
                                 text-xs font-bold">0</span>
                  }
                }
              </div>
            }
          </div>
        }
      </div>
      <div class="h-24"></div>
    </ion-content>
    <app-footer active="leagues"></app-footer>
  `,
})
export class PredictionsRevealPage extends BasePage implements OnInit {
  private readonly tournamentApi = inject(TournamentApi);
  private readonly predictionApi = inject(PredictionApi);
  private readonly teamNamePipe = new TeamNamePipe();

  public leagueId: string | null = null;
  public type: PredictionType = 'tournament_winner';
  public group: string | null = null;

  public loadingRows = true;
  public rows: RevealRow[] = [];

  private teams: Team[] = [];
  private players: Player[] = [];
  private picks: TournamentPredictionPick[] = [];

  public ngOnInit(): void {
    this.leagueId = this.paramOrNull('id');
    this.type = (this.paramOrNull('type') ?? 'tournament_winner') as PredictionType;
    this.group = this.route.snapshot.queryParamMap.get('group');

    this.subscribe(this.tournamentApi.teams$(), (t) => {
      this.teams = t;
      this.rebuildRows();
    });
    this.subscribe(this.tournamentApi.players$(), (p) => {
      this.players = p;
      this.rebuildRows();
    });

    defer(async () => {
      try {
        await Promise.all([
          this.tournamentApi.fetchTeams(),
          this.tournamentApi.fetchPlayers(),
        ]);
      } catch {
        // Store subscriptions hydrate when data lands.
      }
      if (!this.leagueId) {
        this.loadingRows = false;
        this.cdr.markForCheck();
        return;
      }
      try {
        const res = await this.predictionApi.fetchTournamentInLeague(this.leagueId, this.type, this.group);
        // Defensive: if reached before the tournament locked (e.g. deep link),
        // bounce to the editor so the user can still place their pick.
        if (!res.locked) {
          // Replace (not push) so the back button doesn't ping-pong between
          // this reveal page and the editor — relevant once a PLATINUM owner
          // reopens a scope and a member's cached lock state is briefly stale.
          await this.router.replace(['/leagues', this.leagueId, 'predict', this.type], {
            queryParams: this.group ? { group: this.group } : {},
          });
          return;
        }
        this.picks = res.predictions;
      } catch {
        this.picks = [];
      }
      this.loadingRows = false;
      this.rebuildRows();
    });
  }

  protected heroEmoji(): string {
    return TITLES[this.type]?.emoji ?? '🔒';
  }

  protected heroTitle(): string {
    const base = TITLES[this.type]?.label ?? 'Predicción';
    return this.group ? `Grupo ${this.group} · ${base}` : base;
  }

  private rebuildRows(): void {
    if (this.teams.length === 0 && this.picks.length > 0) {
      // Wait for teams/players before decoding so flags/names resolve.
      return;
    }
    const teamById = new Map(this.teams.map((t) => [t.id, t]));
    const playerById = new Map(this.players.map((p) => [p.id, p]));
    const ctx = {
      teamById,
      playerById,
      teamName: (team: Team) => this.teamNamePipe.transform(team.code, team.name),
    };

    const rows: RevealRow[] = [];
    for (const p of this.picks) {
      const pick = describePick(this.type, p.payloadJson, ctx);
      if (!pick) continue;
      rows.push({
        userId: p.userId,
        displayName: p.displayName,
        isJoker: p.isJoker,
        pointsAwarded: p.pointsAwarded,
        scored: !!p.scoredAt,
        pick,
      });
    }
    // Scored picks first (most relevant for the "pique"), then by name.
    rows.sort((a, b) =>
      b.pointsAwarded - a.pointsAwarded || a.displayName.localeCompare(b.displayName),
    );
    this.rows = rows;
    this.cdr.markForCheck();
  }
}
