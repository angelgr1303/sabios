import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { ExampleStore } from '@domain/store/example/example.store';
import { Example } from '@domain/model/example/example.model';
import { CreateExample } from '@domain/command/example/create-example.command';
import { UpdateExample } from '@domain/command/example/update-example.command';

/**
 * Canonical API service.
 *
 * Pattern:
 *  - Inject `ApiClient` and the feature `Store`.
 *  - `async fetchX()` methods call `ApiClient.get/post`, save into the store.
 *  - Observable selectors (`all$`, `byId$`) are re-exported from the store.
 *  - Sync reads (`syncAll`, `syncById`) are available for guards / non-reactive callers.
 *  - Mutations re-fetch the relevant data after completing.
 */
@Injectable({ providedIn: 'root' })
export class ExampleApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(ExampleStore);

  // --- Observable selectors --------------------------------------------------

  public all$(): Observable<Example[]> {
    return this.store.items$;
  }

  public byId$(id: string): Observable<Example | null> {
    return this.store.byId$(id);
  }

  // --- Sync reads ------------------------------------------------------------

  public syncAll(): Example[] {
    return this.store.syncAll();
  }

  public syncById(id: string): Example | null {
    return this.store.syncById(id);
  }

  // --- Queries (populate the store) ------------------------------------------

  public async fetchAll(): Promise<void> {
    const items = await this.api.get<Example[]>('/example/all');
    this.store.saveAll(items);
    this.store.snapshot();
  }

  public async fetchById(id: string): Promise<void> {
    const item = await this.api.get<Example>(`/example/get/${id}`);
    this.store.save(item);
    this.store.snapshot();
  }

  // --- Mutations (dispatch + re-fetch) ---------------------------------------

  public async create(command: CreateExample): Promise<void> {
    await this.api.post('/example/create', command);
    await this.fetchAll();
  }

  public async update(command: UpdateExample): Promise<void> {
    await this.api.post('/example/update', command);
    await this.fetchById(command.id);
  }

  public async delete(id: string): Promise<void> {
    await this.api.post(`/example/delete/${id}`);
    this.store.remove(id);
    this.store.snapshot();
  }
}
