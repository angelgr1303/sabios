import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { Entitlement } from '@domain/model/entitlement.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface EntitlementState {
  entitlements: Entitlement[];
}

const NAMESPACE = '__sabios_entitlements__';

function emptyState(): EntitlementState {
  return { entitlements: [] };
}

@Injectable({ providedIn: 'root' })
export class EntitlementStore extends ComponentStore<EntitlementState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly entitlements$: Observable<Entitlement[]> = this.select(
    (state) => state.entitlements,
  );

  public byId$(id: string): Observable<Entitlement | null> {
    return this.entitlements$.pipe(map((items) => byId(items, id)));
  }

  public byLeague$(leagueId: string): Observable<Entitlement | null> {
    return this.entitlements$.pipe(
      map((items) => items.find((e) => e.leagueId === leagueId) ?? null),
    );
  }

  public syncById(id: string): Entitlement | null {
    return byId(this.get().entitlements, id);
  }

  public syncByLeague(leagueId: string): Entitlement | null {
    return this.get().entitlements.find((e) => e.leagueId === leagueId) ?? null;
  }

  public readonly saveAll = this.updater<Entitlement[]>((state, incoming) => {
    const merged = mergeArrays(state.entitlements, incoming);
    if (isEqual(state.entitlements, merged)) return state;
    return { ...state, entitlements: merged };
  });

  public readonly save = this.updater<Entitlement>((state, item) => ({
    ...state,
    entitlements: pushOrReplace(state.entitlements, item),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<EntitlementState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
