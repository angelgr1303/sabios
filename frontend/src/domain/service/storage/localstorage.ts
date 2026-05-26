import { Injectable, inject } from '@angular/core';
import { Storage } from '@ionic/storage-angular';

/**
 * Unified storage wrapper.
 *
 * - **Async methods** (`set`, `get`, …) use `@ionic/storage` → IndexedDB (falls back to LocalStorage).
 * - **Sync methods** (`syncSet`, `syncGet`, …) use the browser's `localStorage`.
 *
 * Rule of thumb:
 *  - Auth state → sync (must be instantly available on page reload).
 *  - Heavy stores → async (large payloads, offline-first).
 */
@Injectable({ providedIn: 'root' })
export class Localstorage {
  private readonly storage = inject(Storage);
  private ready: Promise<Storage> | null = null;

  public async init(): Promise<void> {
    if (!this.ready) {
      this.ready = this.storage.create();
    }
    await this.ready;
  }

  // --- Async (IndexedDB) — disabled to avoid iOS corruption issues ----------
  // Reads and writes are no-ops. Data loads from the API on each session.
  // Auth state uses the sync (localStorage) methods below, unaffected.

  public async set(_key: string, _value: string): Promise<void> { }

  public async setAny<T>(_key: string, _value: T): Promise<void> { }

  public async get(_key: string): Promise<string | null> {
    return null;
  }

  public async getAny<T>(_key: string): Promise<T | null> { return null; }

  public async remove(_key: string): Promise<void> { }

  public async clear(): Promise<void> { }

  // --- Sync (localStorage) ---------------------------------------------------

  public syncSet(key: string, value: string): void {
    localStorage.setItem(key, value);
  }

  public syncSetObj<T>(key: string, value: T): void {
    localStorage.setItem(key, JSON.stringify(value));
  }

  public syncGet(key: string): string | null {
    return localStorage.getItem(key);
  }

  public syncGetObj<T>(key: string): T | null {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  public syncRemove(key: string): void {
    localStorage.removeItem(key);
  }
}
