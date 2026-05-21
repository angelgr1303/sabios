import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { Example } from '@domain/model/example/example.model';
import { ExampleState, emptyExampleState } from './example.state';
import { mergeArrays, pushOrReplace, isEqual } from '@domain/function/array.helper';
import { byId } from '@domain/function/search.helper';
import { defer } from '@domain/function/promise.helper';
import { Localstorage } from '@domain/service/storage/localstorage';

const NAMESPACE = '__example__';

/**
 * Canonical Component Store following the skeleton conventions.
 *
 * - Global singleton (`providedIn: 'root'`).
 * - Extends `ComponentStore<State>`.
 * - `saveAll()` uses `mergeArrays()` + `isEqual` guard to avoid infinite loops.
 * - `save()` uses `pushOrReplace()` for upserts.
 * - `snapshot()` persists to IndexedDB via `defer()` (non-blocking).
 * - `restore()` hydrates from IndexedDB asynchronously.
 * - `reset()` returns to empty state.
 */
@Injectable({ providedIn: 'root' })
export class ExampleStore extends ComponentStore<ExampleState> {
  private readonly storage = inject(Localstorage);

  constructor() {
    super(emptyExampleState());
  }

  // --- Selectors (public readonly observables) -------------------------------

  public readonly items$: Observable<Example[]> = this.select((state) => state.items);

  public byId$(id: string): Observable<Example | null> {
    return this.items$.pipe(map((items) => byId(items, id)));
  }

  // --- Sync reads ------------------------------------------------------------

  public syncAll(): Example[] {
    return this.get().items;
  }

  public syncById(id: string): Example | null {
    return byId(this.get().items, id);
  }

  // --- Updaters --------------------------------------------------------------

  /** Merges an incoming batch. Guarded against no-op updates. */
  public readonly saveAll = this.updater<Example[]>((state, incoming) => {
    const merged = mergeArrays(state.items, incoming);
    if (isEqual(state.items, merged)) return state;
    return { ...state, items: merged };
  });

  /** Upserts a single entity. */
  public readonly save = this.updater<Example>((state, item) => ({
    ...state,
    items: pushOrReplace(state.items, item),
  }));

  public readonly remove = this.updater<string>((state, id) => ({
    ...state,
    items: state.items.filter((item) => item.id !== id),
  }));

  public readonly reset = this.updater<void>(() => emptyExampleState());

  // --- Persistence -----------------------------------------------------------

  public snapshot(): void {
    const state = this.get();
    defer(async () => await this.storage.setAny(NAMESPACE, state));
  }

  public async restore(): Promise<void> {
    const state = await this.storage.getAny<ExampleState>(NAMESPACE);
    if (state) this.setState(state);
  }
}
