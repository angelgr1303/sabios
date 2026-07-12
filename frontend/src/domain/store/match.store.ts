import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { Match, MatchStage, MatchStatus } from '@domain/model/match.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface MatchState {
  matches: Match[];
}

const NAMESPACE = '__sabios_matches__';

function emptyState(): MatchState {
  return { matches: [] };
}

@Injectable({ providedIn: 'root' })
export class MatchStore extends ComponentStore<MatchState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly matches$: Observable<Match[]> = this.select((state) => state.matches);

  public byId$(id: string): Observable<Match | null> {
    return this.matches$.pipe(map((items) => byId(items, id)));
  }

  public byStage$(stage: MatchStage): Observable<Match[]> {
    return this.matches$.pipe(
      map((items) => items.filter((m) => m.stage === stage)),
    );
  }

  public byStatus$(status: MatchStatus): Observable<Match[]> {
    return this.matches$.pipe(
      map((items) => items.filter((m) => m.status === status)),
    );
  }

  /** Nº de elementos cacheados — para saltarse re-fetches con el store caliente. */
  public syncCount(): number {
    return this.get().matches.length;
  }

  public syncById(id: string): Match | null {
    return byId(this.get().matches, id);
  }

  public syncByStage(stage: MatchStage): Match[] {
    return this.get().matches.filter((m) => m.stage === stage);
  }

  public readonly saveAll = this.updater<Match[]>((state, incoming) => {
    const merged = mergeArrays(state.matches, incoming);
    if (isEqual(state.matches, merged)) return state;
    return { ...state, matches: merged };
  });

  public readonly save = this.updater<Match>((state, item) => ({
    ...state,
    matches: pushOrReplace(state.matches, item),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<MatchState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
