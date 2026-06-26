import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { Prediction, PredictionType } from '@domain/model/prediction.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface PredictionState {
  predictions: Prediction[];
}

const NAMESPACE = '__sabios_predictions__';

function emptyState(): PredictionState {
  return { predictions: [] };
}

@Injectable({ providedIn: 'root' })
export class PredictionStore extends ComponentStore<PredictionState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly predictions$: Observable<Prediction[]> = this.select(
    (state) => state.predictions,
  );

  public byId$(id: string): Observable<Prediction | null> {
    return this.predictions$.pipe(map((items) => byId(items, id)));
  }

  public byLeague$(leagueId: string): Observable<Prediction[]> {
    return this.predictions$.pipe(
      map((items) => items.filter((p) => p.leagueId === leagueId)),
    );
  }

  public byLeagueAndType$(leagueId: string, type: PredictionType): Observable<Prediction[]> {
    return this.predictions$.pipe(
      map((items) => items.filter((p) => p.leagueId === leagueId && p.type === type)),
    );
  }

  public syncById(id: string): Prediction | null {
    return byId(this.get().predictions, id);
  }

  public syncByLeague(leagueId: string): Prediction[] {
    return this.get().predictions.filter((p) => p.leagueId === leagueId);
  }

  public readonly saveAll = this.updater<Prediction[]>((state, incoming) => {
    const merged = mergeArrays(state.predictions, incoming);
    if (isEqual(state.predictions, merged)) return state;
    return { ...state, predictions: merged };
  });

  /**
   * Replace the caller's predictions for a single league with the authoritative
   * set from `GET /predictions/{leagueId}`. Unlike {@link saveAll} (a merge by
   * id), this DROPS predictions the server no longer returns — essential so a
   * deleted conditional add-on (e.g. the penalty-winner pick after switching to
   * extra time) doesn't linger in the store and resurface as a stale chip on
   * reload. Other leagues' predictions are left untouched.
   */
  public readonly replaceForLeague = this.updater<{ leagueId: string; items: Prediction[] }>(
    (state, { leagueId, items }) => {
      const others = state.predictions.filter((p) => p.leagueId !== leagueId);
      const next = [...others, ...items];
      if (isEqual(state.predictions, next)) return state;
      return { ...state, predictions: next };
    },
  );

  public readonly save = this.updater<Prediction>((state, item) => ({
    ...state,
    predictions: pushOrReplace(state.predictions, item),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<PredictionState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
