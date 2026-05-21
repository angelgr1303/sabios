import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import {
  LeaderboardEntry,
  leaderboardId,
  withLeaderboardId,
} from '@domain/model/leaderboard.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface LeaderboardState {
  entries: LeaderboardEntry[];
}

const NAMESPACE = '__sabios_leaderboard__';

function emptyState(): LeaderboardState {
  return { entries: [] };
}

/** Ensures every incoming entry has a stable synthetic id. */
function normalize(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return entries.map((e) => (e.id ? e : withLeaderboardId(e)));
}

@Injectable({ providedIn: 'root' })
export class LeaderboardStore extends ComponentStore<LeaderboardState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly entries$: Observable<LeaderboardEntry[]> = this.select(
    (state) => state.entries,
  );

  public byId$(id: string): Observable<LeaderboardEntry | null> {
    return this.entries$.pipe(map((items) => byId(items, id)));
  }

  public byLeague$(leagueId: string): Observable<LeaderboardEntry[]> {
    return this.entries$.pipe(
      map((items) =>
        items
          .filter((e) => e.leagueId === leagueId)
          .sort((a, b) => a.position - b.position),
      ),
    );
  }

  public syncById(id: string): LeaderboardEntry | null {
    return byId(this.get().entries, id);
  }

  public syncByLeague(leagueId: string): LeaderboardEntry[] {
    return this.get()
      .entries.filter((e) => e.leagueId === leagueId)
      .sort((a, b) => a.position - b.position);
  }

  public syncByLeagueAndUser(leagueId: string, userId: string): LeaderboardEntry | null {
    return byId(this.get().entries, leaderboardId(leagueId, userId));
  }

  public readonly saveAll = this.updater<LeaderboardEntry[]>((state, incoming) => {
    const merged = mergeArrays(state.entries, normalize(incoming));
    if (isEqual(state.entries, merged)) return state;
    return { ...state, entries: merged };
  });

  public readonly save = this.updater<LeaderboardEntry>((state, item) => ({
    ...state,
    entries: pushOrReplace(state.entries, item.id ? item : withLeaderboardId(item)),
  }));

  /** Replaces the entries for a single league with a freshly fetched batch. */
  public readonly replaceForLeague = this.updater<{ leagueId: string; entries: LeaderboardEntry[] }>(
    (state, payload) => {
      const others = state.entries.filter((e) => e.leagueId !== payload.leagueId);
      const next = [...others, ...normalize(payload.entries)];
      if (isEqual(state.entries, next)) return state;
      return { ...state, entries: next };
    },
  );

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<LeaderboardState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
