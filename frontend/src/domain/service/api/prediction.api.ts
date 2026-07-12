import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { PredictionStore } from '@domain/store/prediction.store';
import { Prediction, PredictionType, MatchPredictionPick, TournamentPredictionsInLeague, MatchPlatinumPredictionsInLeague, MonthMvpPredictionsInLeague } from '@domain/model/prediction.model';
import { PlacePrediction } from '@domain/command/prediction.command';

/** Wire response shape for the league-scoped per-match picks endpoint. */
export interface MatchPredictionsInLeague {
  /** Free editing closed (jornada start for PD/CL, kickoff for WC). */
  locked: boolean;
  /**
   * The match itself has kicked off → actual picks/scores are visible. Between
   * jornada-start and kickoff, a coins-enabled league still returns the full
   * roster of who predicted (names only) so rivals can be sabotaged.
   */
  revealed?: boolean;
  predictions: MatchPredictionPick[];
}

/**
 * `/user/predictions/*` API service.
 *
 * Routes:
 *  - `GET  /user/predictions/{leagueId}`            → fetchForLeague
 *  - `POST /user/predictions/place`                 → place (create or update)
 *  - `POST /user/predictions/joker/{leagueId}`      → joker (PRO only)
 */
@Injectable({ providedIn: 'root' })
export class PredictionApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(PredictionStore);

  // --- Selectors ------------------------------------------------------------

  public all$(): Observable<Prediction[]> {
    return this.store.predictions$;
  }

  public byId$(id: string): Observable<Prediction | null> {
    return this.store.byId$(id);
  }

  public byLeague$(leagueId: string): Observable<Prediction[]> {
    return this.store.byLeague$(leagueId);
  }

  public byLeagueAndType$(leagueId: string, type: PredictionType): Observable<Prediction[]> {
    return this.store.byLeagueAndType$(leagueId, type);
  }

  public syncById(id: string): Prediction | null {
    return this.store.syncById(id);
  }

  public syncByLeague(leagueId: string): Prediction[] {
    return this.store.syncByLeague(leagueId);
  }

  // --- Queries --------------------------------------------------------------

  public async fetchForLeague(leagueId: string): Promise<void> {
    const items = await this.api.get<Prediction[]>(`/predictions/${leagueId}`);
    // Authoritative for this league: replace its slice (don't merge) so a
    // deleted add-on (e.g. penalty winner → switched to extra time) is removed
    // and can't resurface as a stale chip after reload.
    this.store.replaceForLeague({ leagueId, items });
    this.store.snapshot();
  }

  /**
   * League-scoped picks for a single match. Before kickoff the response
   * contains only the caller's own pick; after kickoff (locked === true)
   * it contains every league member's pick + score.
   */
  public async fetchMatchInLeague(
    leagueId: string,
    matchId: string,
  ): Promise<MatchPredictionsInLeague> {
    return this.api.get<MatchPredictionsInLeague>(
      `/predictions/league/${leagueId}/match/${matchId}`,
    );
  }

  /**
   * League-scoped picks for a tournament-wide / per-group prediction. Before
   * the tournament starts the response contains only the caller's own pick;
   * once the opening match kicks off (locked === true) it contains every
   * member's pick. `group` is the group key for `group_winner` / `group_third`.
   */
  public async fetchTournamentInLeague(
    leagueId: string,
    type: PredictionType,
    group?: string | null,
  ): Promise<TournamentPredictionsInLeague> {
    const suffix = group ? `?group=${encodeURIComponent(group)}` : '';
    return this.api.get<TournamentPredictionsInLeague>(
      `/predictions/league/${leagueId}/tournament/${type}${suffix}`,
    );
  }

  /**
   * League-scoped PLATINUM per-match picks (cards / MVP / goalscorer). Before
   * kickoff the response contains only the caller's own picks; after kickoff
   * (locked === true) it contains every member's picks so the league can
   * compare. Only PLATINUM leagues hold these, so other tiers get an empty list.
   */
  public async fetchMatchPlatinumInLeague(
    leagueId: string,
    matchId: string,
  ): Promise<MatchPlatinumPredictionsInLeague> {
    return this.api.get<MatchPlatinumPredictionsInLeague>(
      `/predictions/league/${leagueId}/match/${matchId}/platinum`,
    );
  }

  /**
   * League-scoped `month_mvp` picks for a single month ("YYYY-MM"). A month
   * locks == reveals at the kickoff of that month's first match: before then the
   * response contains only the caller's own pick; once locked it contains every
   * member's pick so the league can compare.
   */
  public async fetchMonthMvp(
    leagueId: string,
    monthKey: string,
  ): Promise<MonthMvpPredictionsInLeague> {
    return this.api.get<MonthMvpPredictionsInLeague>(
      `/predictions/league/${leagueId}/season/month_mvp/${monthKey}`,
    );
  }

  // --- Mutations ------------------------------------------------------------

  public async place(command: PlacePrediction): Promise<void> {
    await this.api.post('/predictions/place', command);
    await this.fetchForLeague(command.leagueId);
  }

  /**
   * Delete the caller's prediction in the (type, targetId) slot. Used to
   * reconcile the conditional knockout-draw add-ons (prórroga / penaltis) when
   * the predicted score stops being a draw or the choice changes.
   */
  public async remove(leagueId: string, type: PredictionType, targetId: string): Promise<void> {
    await this.api.delete(`/predictions/${leagueId}/${type}/${targetId}`);
    await this.fetchForLeague(leagueId);
  }

  public async joker(leagueId: string, predictionId: string): Promise<void> {
    await this.api.post(`/predictions/joker/${leagueId}/${predictionId}`, {});
    await this.fetchForLeague(leagueId);
  }
}
