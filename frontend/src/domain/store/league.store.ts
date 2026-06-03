import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { League } from '@domain/model/league.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface LeagueState {
  leagues: League[];
  /**
   * True once `fetchAll` has resolved at least once this session. Lets the UI
   * tell "not fetched yet" apart from "fetched, user has zero leagues" — both
   * of which are `leagues: []`. Without it, the empty boot state masquerades as
   * "free-only user", flashing the ad banner / empty-state before data lands.
   */
  loaded: boolean;
}

const NAMESPACE = '__sabios_leagues__';

function emptyState(): LeagueState {
  return { leagues: [], loaded: false };
}

@Injectable({ providedIn: 'root' })
export class LeagueStore extends ComponentStore<LeagueState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly leagues$: Observable<League[]> = this.select((state) => state.leagues);
  public readonly loaded$: Observable<boolean> = this.select((state) => state.loaded);

  public byId$(id: string): Observable<League | null> {
    return this.leagues$.pipe(map((items) => byId(items, id)));
  }

  public syncById(id: string): League | null {
    return byId(this.get().leagues, id);
  }

  public readonly saveAll = this.updater<League[]>((state, incoming) => {
    const merged = mergeArrays(state.leagues, incoming);
    // Always flip `loaded` true here — `saveAll` only runs after `fetchAll`
    // resolves, so an empty `incoming` still means "fetched, no leagues".
    if (isEqual(state.leagues, merged)) {
      return state.loaded ? state : { ...state, loaded: true };
    }
    return { ...state, leagues: merged, loaded: true };
  });

  public readonly save = this.updater<League>((state, item) => ({
    ...state,
    leagues: pushOrReplace(state.leagues, item),
  }));

  public readonly remove = this.updater<string>((state, id) => ({
    ...state,
    leagues: state.leagues.filter((l) => l.id !== id),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<LeagueState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
