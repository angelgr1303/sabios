import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { Tournament } from '@domain/model/tournament.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface TournamentState {
  tournaments: Tournament[];
}

const NAMESPACE = '__sabios_tournaments__';

function emptyState(): TournamentState {
  return { tournaments: [] };
}

/**
 * Single-tournament store with array-shaped state for symmetry with the
 * rest of the codebase. `current$` / `syncCurrent()` return the (only) row.
 */
@Injectable({ providedIn: 'root' })
export class TournamentStore extends ComponentStore<TournamentState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly tournaments$: Observable<Tournament[]> = this.select(
    (state) => state.tournaments,
  );

  public readonly current$: Observable<Tournament | null> = this.tournaments$.pipe(
    map((items) => (items.length > 0 ? items[0] : null)),
  );

  public byId$(id: string): Observable<Tournament | null> {
    return this.tournaments$.pipe(map((items) => byId(items, id)));
  }

  public syncCurrent(): Tournament | null {
    const items = this.get().tournaments;
    return items.length > 0 ? items[0] : null;
  }

  public syncById(id: string): Tournament | null {
    return byId(this.get().tournaments, id);
  }

  public readonly saveAll = this.updater<Tournament[]>((state, incoming) => {
    const merged = mergeArrays(state.tournaments, incoming);
    if (isEqual(state.tournaments, merged)) return state;
    return { ...state, tournaments: merged };
  });

  public readonly save = this.updater<Tournament>((state, item) => ({
    ...state,
    tournaments: pushOrReplace(state.tournaments, item),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<TournamentState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
