import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { isEqual } from 'lodash-es';

import { User } from '@domain/model/user.model';
import { mergeArrays, pushOrReplace } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { StorageService } from '@domain/service/storage/storage.service';

interface UserState {
  users: User[];
}

const NAMESPACE = '__sabios_users__';

function emptyState(): UserState {
  return { users: [] };
}

@Injectable({ providedIn: 'root' })
export class UserStore extends ComponentStore<UserState> {
  private readonly storage = inject(StorageService);

  constructor() {
    super(emptyState());
  }

  public readonly users$: Observable<User[]> = this.select((state) => state.users);

  public byId$(id: string): Observable<User | null> {
    return this.users$.pipe(map((items) => byId(items, id)));
  }

  public syncById(id: string): User | null {
    return byId(this.get().users, id);
  }

  public readonly saveAll = this.updater<User[]>((state, incoming) => {
    const merged = mergeArrays(state.users, incoming);
    if (isEqual(state.users, merged)) return state;
    return { ...state, users: merged };
  });

  public readonly save = this.updater<User>((state, item) => ({
    ...state,
    users: pushOrReplace(state.users, item),
  }));

  public readonly reset = this.updater<void>(() => emptyState());

  /** Persists the current state asynchronously (non-blocking). */
  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<UserState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
