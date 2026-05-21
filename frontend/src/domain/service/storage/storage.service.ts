import { Injectable, inject } from '@angular/core';

import { Localstorage } from './localstorage';

/**
 * Thin façade exposing the canonical `setAny / getAny / removeAny` surface
 * required by the domain layer's stores.
 *
 * Internally delegates to `Localstorage` (which wraps `@ionic/storage-angular`
 * — IndexedDB primary, LocalStorage fallback).
 *
 * Auth state should NOT use this — it uses raw `localStorage` directly so it
 * is available synchronously on bootstrap.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly storage = inject(Localstorage);

  public async setAny<T>(key: string, value: T): Promise<void> {
    await this.storage.setAny(key, value);
  }

  public async getAny<T>(key: string): Promise<T | null> {
    return await this.storage.getAny<T>(key);
  }

  public async removeAny(key: string): Promise<void> {
    await this.storage.remove(key);
  }

  /** Ensures the underlying engine is initialized. Safe to call multiple times. */
  public async init(): Promise<void> {
    await this.storage.init();
  }
}
