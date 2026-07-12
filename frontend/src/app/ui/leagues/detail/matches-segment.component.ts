import { ChangeDetectionStrategy, Component, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { MatchCardComponent } from '@app/ui/shared/components/match-card.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { Router } from '@domain/ionic/router';
import { BaseComponent } from '@app/ui/shared/base/base.component';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { PredictionApi } from '@domain/service/api/prediction.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { League, competitionOf } from '@domain/model/league.model';
import { Match } from '@domain/model/match.model';
import { Team } from '@domain/model/team.model';
import {
  Prediction, parsePayload, MatchExactPayload,
} from '@domain/model/prediction.model';
import { defer } from '@domain/function/promise.helper';

interface MatchVm {
  id: string;
  matchday: string;
  competitionCode?: string;
  homeTeam: { code: string; name: string; crestUrl?: string };
  awayTeam: { code: string; name: string; crestUrl?: string };
  homeGoals?: number;
  awayGoals?: number;
  kickoffAt: string;
  status: Match['status'];
}

interface PredictionLike { matchId: string; homeGoals?: number; awayGoals?: number }

/**
 * Matches view within a league context: shows each fixture with the user's
 * own per-match prediction inline (if any).
 */
@Component({
  selector: 'app-matches-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, MatchCardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (matches.length === 0) {
      <app-empty-state
        icon="football-outline"
        title="Sin partidos cargados"
        subtitle="Los partidos de la competición aparecerán aquí cuando estén disponibles.">
      </app-empty-state>
    } @else {
      <div class="flex flex-col gap-3 pt-2">
        @for (match of matches; track match.id) {
          <app-match-card
            class="cv-auto"
            [match]="match"
            [myPrediction]="predictionFor(match.id)"
            (click)="open(match.id)">
          </app-match-card>
        }
      </div>
    }
  `,
})
export class MatchesSegmentComponent extends BaseComponent implements OnInit {
  @Input() public leagueId: string | null = null;

  private readonly router = inject(Router);
  private readonly tournamentApi = inject(TournamentApi);
  private readonly predictionApi = inject(PredictionApi);
  private readonly leagueApi = inject(LeagueApi);

  public matches: MatchVm[] = [];
  public predictionsByMatch: Record<string, PredictionLike> = {};

  private rawMatches: Match[] = [];
  private teams: Team[] = [];
  private league: League | null = null;

  public ngOnInit(): void {
    this.subscribe(this.tournamentApi.teams$(), (t) => {
      this.teams = t;
      this.rebuild();
    });
    this.subscribe(this.tournamentApi.matches$(), (m) => {
      this.rawMatches = m;
      this.rebuild();
    });
    if (this.leagueId) {
      this.subscribe(this.leagueApi.byId$(this.leagueId), (l) => {
        this.league = l;
        this.rebuild();
      });
      this.subscribe(this.predictionApi.byLeague$(this.leagueId), (preds) => {
        this.rebuildPredictions(preds);
      });
    }
    defer(async () => {
      try {
        const tasks: Array<Promise<unknown>> = [
          this.tournamentApi.fetchTeams(),
          this.tournamentApi.fetchMatches(),
        ];
        if (this.leagueId) {
          tasks.push(this.predictionApi.fetchForLeague(this.leagueId));
        }
        await Promise.all(tasks);
      } catch {
        // store-subs hydrate when data lands
      }
    });
  }

  private rebuild(): void {
    if (this.teams.length === 0 || this.rawMatches.length === 0) {
      this.matches = [];
      return;
    }
    const byId = new Map(this.teams.map((t) => [t.id, t]));
    // Scope to the league's competition so a WC league never lists PD/CL fixtures.
    const code = competitionOf(this.league);
    const scoped = this.rawMatches.filter((m) => (m.competitionCode ?? 'WC') === code);
    // Club competitions show real crest images; the World Cup keeps flag emojis
    // (no crestUrl passed → the card/badge falls back to the flag).
    const club = code !== 'WC';
    const list: MatchVm[] = scoped.map((m) => ({
      id: m.id,
      matchday: m.matchday,
      competitionCode: m.competitionCode,
      kickoffAt: m.kickoffAt,
      status: m.status,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      homeTeam: { code: byId.get(m.homeTeamId)?.code ?? '', name: byId.get(m.homeTeamId)?.name ?? '', crestUrl: club ? byId.get(m.homeTeamId)?.crestUrl : undefined },
      awayTeam: { code: byId.get(m.awayTeamId)?.code ?? '', name: byId.get(m.awayTeamId)?.name ?? '', crestUrl: club ? byId.get(m.awayTeamId)?.crestUrl : undefined },
    }));
    list.sort((a, b) => new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime());
    this.matches = list;
  }

  private rebuildPredictions(preds: Prediction[]): void {
    const out: Record<string, PredictionLike> = {};
    for (const p of preds) {
      if (p.type !== 'match_exact') continue;
      const payload = parsePayload(p) as MatchExactPayload | null;
      if (!payload) continue;
      out[payload.matchId] = {
        matchId: payload.matchId,
        homeGoals: payload.homeGoals,
        awayGoals: payload.awayGoals,
      };
    }
    this.predictionsByMatch = out;
  }

  protected predictionFor(matchId: string): PredictionLike | null {
    return this.predictionsByMatch[matchId] ?? null;
  }

  protected async open(id: string): Promise<void> {
    // Forward the current league as a query param so the match detail
    // page lands with that league pre-selected on its scope chip strip.
    if (this.leagueId) {
      await this.router.navigate(['/matches', id], { queryParams: { leagueId: this.leagueId } });
    } else {
      await this.router.navigate(['/matches', id]);
    }
  }
}
