import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { ReactionStore } from '@domain/store/reaction.store';
import { Reaction, ReactionsByPrediction } from '@domain/model/reaction.model';
import { uuid } from '@domain/function/uuid.helper';

/**
 * `/user/reactions/*` API service.
 *
 * Routes:
 *  - `POST   /reactions`                         → addReaction
 *  - `DELETE  /reactions/{predictionId}`          → removeReaction
 *  - `GET    /reactions/{leagueId}/{matchId}`     → fetchForMatch
 */
@Injectable({ providedIn: 'root' })
export class ReactionApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(ReactionStore);

  // --- Selectors ---

  public forMatch$(leagueId: string, matchId: string): Observable<ReactionsByPrediction> {
    return this.store.forMatch$(leagueId, matchId);
  }

  public forPrediction$(leagueId: string, matchId: string, predictionId: string): Observable<Reaction[]> {
    return this.store.forPrediction$(leagueId, matchId, predictionId);
  }

  public syncForMatch(leagueId: string, matchId: string): ReactionsByPrediction {
    return this.store.syncForMatch(leagueId, matchId);
  }

  // --- Queries ---

  public async fetchForMatch(leagueId: string, matchId: string): Promise<void> {
    const reactions = await this.api.get<ReactionsByPrediction>(
      `/reactions/${leagueId}/${matchId}`,
    );
    this.store.setForMatch({ leagueId, matchId, reactions });
  }

  // --- Mutations ---

  public async addReaction(
    predictionId: string,
    leagueId: string,
    matchId: string,
    emoji: string,
  ): Promise<void> {
    await this.api.post('/reactions', {
      id: uuid(),
      predictionId,
      leagueId,
      targetId: matchId,
      emoji,
    });
    // Refresh reactions for the match to get the updated state.
    await this.fetchForMatch(leagueId, matchId);
  }

  public async removeReaction(
    predictionId: string,
    leagueId: string,
    matchId: string,
  ): Promise<void> {
    await this.api.delete(`/reactions/${predictionId}`, { leagueId });
    await this.fetchForMatch(leagueId, matchId);
  }
}
