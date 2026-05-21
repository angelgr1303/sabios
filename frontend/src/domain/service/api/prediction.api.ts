import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { PredictionStore } from '@domain/store/prediction.store';
import { Prediction, PredictionType } from '@domain/model/prediction.model';
import {
  MarkJokerOnPrediction,
  PlacePrediction,
} from '@domain/command/prediction.command';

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
    this.store.saveAll(items);
    this.store.snapshot();
  }

  // --- Mutations ------------------------------------------------------------

  public async place(command: PlacePrediction): Promise<void> {
    await this.api.post('/predictions/place', command);
    await this.fetchForLeague(command.leagueId);
  }

  public async joker(leagueId: string, predictionId: string): Promise<void> {
    const command: MarkJokerOnPrediction = { leagueId, predictionId };
    await this.api.post(`/predictions/joker/${leagueId}`, { predictionId: command.predictionId });
    await this.fetchForLeague(leagueId);
  }
}
