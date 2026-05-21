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

  // --- Async (IndexedDB) -----------------------------------------------------

  public async set(key: string, value: string): Promise<void> {
    await this.init();
    await this.storage.set(key, value);
  }

  public async setAny<T>(key: string, value: T): Promise<void> {
    await this.init();
    await this.storage.set(key, JSON.stringify(value));
  }

  public async get(key: string): Promise<string | null> {
    await this.init();
    return (await this.storage.get(key)) ?? null;
  }

  public async getAny<T>(key: string): Promise<T | null> {
    await this.init();
    const raw = await this.storage.get(key);
    if (raw === null || raw === undefined) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  public async remove(key: string): Promise<void> {
    await this.init();
    await this.storage.remove(key);
  }

  public async clear(): Promise<void> {
    await this.init();
    await this.storage.clear();
  }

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
