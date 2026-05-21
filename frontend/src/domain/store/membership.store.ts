import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { Membership } from '@domain/model/membership.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface MembershipState {
  memberships: Membership[];
}

const NAMESPACE = '__sabios_memberships__';

function emptyState(): MembershipState {
  return { memberships: [] };
}

@Injectable({ providedIn: 'root' })
export class MembershipStore extends ComponentStore<MembershipState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly memberships$: Observable<Membership[]> = this.select(
    (state) => state.memberships,
  );

  public byId$(id: string): Observable<Membership | null> {
    return this.memberships$.pipe(map((items) => byId(items, id)));
  }

  public byLeague$(leagueId: string): Observable<Membership[]> {
    return this.memberships$.pipe(
      map((items) => items.filter((m) => m.leagueId === leagueId)),
    );
  }

  public syncById(id: string): Membership | null {
    return byId(this.get().memberships, id);
  }

  public syncByLeague(leagueId: string): Membership[] {
    return this.get().memberships.filter((m) => m.leagueId === leagueId);
  }

  public readonly saveAll = this.updater<Membership[]>((state, incoming) => {
    const merged = mergeArrays(state.memberships, incoming);
    if (isEqual(state.memberships, merged)) return state;
    return { ...state, memberships: merged };
  });

  public readonly save = this.updater<Membership>((state, item) => ({
    ...state,
    memberships: pushOrReplace(state.memberships, item),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<MembershipState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
