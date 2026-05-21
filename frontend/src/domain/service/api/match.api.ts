import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { MatchStore } from '@domain/store/match.store';
import { Match, MatchStage } from '@domain/model/match.model';

/**
 * Match-specific façade.
 *
 * A thin specialization of {@link TournamentApi} for pages that only care
 * about matches — e.g. `/matches/:id` and the matchday widgets.
 *
 * Routes:
 *  - `GET /public/matches`         → fetchAll
 *  - `GET /public/matches/{id}`    → fetchById
 *
 * Public routes are forced even for authenticated users — see the
 * `/public/` prefix handling in `RouteGenerator.generate`.
 */
@Injectable({ providedIn: 'root' })
export class MatchApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(MatchStore);

  public all$(): Observable<Match[]> {
    return this.store.matches$;
  }

  public byId$(id: string): Observable<Match | null> {
    return this.store.byId$(id);
  }

  public byStage$(stage: MatchStage): Observable<Match[]> {
    return this.store.byStage$(stage);
  }

  public syncById(id: string): Match | null {
    return this.store.syncById(id);
  }

  public async fetchAll(): Promise<void> {
    const matches = await this.api.get<Match[]>('/public/matches');
    this.store.saveAll(matches);
    this.store.snapshot();
  }

  public async fetchById(id: string): Promise<void> {
    const match = await this.api.get<Match>(`/public/matches/${id}`);
    this.store.save(match);
    this.store.snapshot();
  }
}
