import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { Team } from '@domain/model/team.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface TeamState {
  teams: Team[];
}

const NAMESPACE = '__sabios_teams__';

function emptyState(): TeamState {
  return { teams: [] };
}

@Injectable({ providedIn: 'root' })
export class TeamStore extends ComponentStore<TeamState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly teams$: Observable<Team[]> = this.select((state) => state.teams);

  public byId$(id: string): Observable<Team | null> {
    return this.teams$.pipe(map((items) => byId(items, id)));
  }

  public byGroup$(groupKey: string): Observable<Team[]> {
    return this.teams$.pipe(
      map((items) => items.filter((t) => t.groupKey === groupKey)),
    );
  }

  /** Nº de elementos cacheados — para saltarse re-fetches con el store caliente. */
  public syncCount(): number {
    return this.get().teams.length;
  }

  public syncById(id: string): Team | null {
    return byId(this.get().teams, id);
  }

  public syncByGroup(groupKey: string): Team[] {
    return this.get().teams.filter((t) => t.groupKey === groupKey);
  }

  public readonly saveAll = this.updater<Team[]>((state, incoming) => {
    const merged = mergeArrays(state.teams, incoming);
    if (isEqual(state.teams, merged)) return state;
    return { ...state, teams: merged };
  });

  public readonly save = this.updater<Team>((state, item) => ({
    ...state,
    teams: pushOrReplace(state.teams, item),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<TeamState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
