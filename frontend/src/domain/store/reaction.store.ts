import { Injectable } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { Reaction, ReactionsByPrediction } from '@domain/model/reaction.model';

interface ReactionState {
  /** Reactions keyed by `{leagueId}:{matchId}` for cache busting. */
  byKey: Record<string, ReactionsByPrediction>;
}

function emptyState(): ReactionState {
  return { byKey: {} };
}

@Injectable({ providedIn: 'root' })
export class ReactionStore extends ComponentStore<ReactionState> {
  constructor() {
    super(emptyState());
  }

  // --- Selectors ---

  public forMatch$(leagueId: string, matchId: string): Observable<ReactionsByPrediction> {
    const key = `${leagueId}:${matchId}`;
    return this.select((state) => state.byKey[key] ?? {});
  }

  public forPrediction$(leagueId: string, matchId: string, predictionId: string): Observable<Reaction[]> {
    return this.forMatch$(leagueId, matchId).pipe(
      map((grouped) => grouped[predictionId] ?? []),
    );
  }

  public syncForMatch(leagueId: string, matchId: string): ReactionsByPrediction {
    const key = `${leagueId}:${matchId}`;
    return this.get().byKey[key] ?? {};
  }

  // --- Updaters ---

  public readonly setForMatch = this.updater<{ leagueId: string; matchId: string; reactions: ReactionsByPrediction }>(
    (state, { leagueId, matchId, reactions }) => {
      const key = `${leagueId}:${matchId}`;
      return {
        ...state,
        byKey: { ...state.byKey, [key]: reactions },
      };
    },
  );

  public readonly reset = this.updater<void>(() => emptyState());
}
