import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { Player } from '@domain/model/player.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface PlayerState {
  players: Player[];
}

const NAMESPACE = '__sabios_players__';

function emptyState(): PlayerState {
  return { players: [] };
}

@Injectable({ providedIn: 'root' })
export class PlayerStore extends ComponentStore<PlayerState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly players$: Observable<Player[]> = this.select((state) => state.players);

  public byId$(id: string): Observable<Player | null> {
    return this.players$.pipe(map((items) => byId(items, id)));
  }

  public byTeam$(teamId: string): Observable<Player[]> {
    return this.players$.pipe(
      map((items) => items.filter((p) => p.teamId === teamId)),
    );
  }

  /** Nº de elementos cacheados — para saltarse re-fetches con el store caliente. */
  public syncCount(): number {
    return this.get().players.length;
  }

  public syncById(id: string): Player | null {
    return byId(this.get().players, id);
  }

  public syncByTeam(teamId: string): Player[] {
    return this.get().players.filter((p) => p.teamId === teamId);
  }

  public readonly saveAll = this.updater<Player[]>((state, incoming) => {
    const merged = mergeArrays(state.players, incoming);
    if (isEqual(state.players, merged)) return state;
    return { ...state, players: merged };
  });

  public readonly save = this.updater<Player>((state, item) => ({
    ...state,
    players: pushOrReplace(state.players, item),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<PlayerState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
