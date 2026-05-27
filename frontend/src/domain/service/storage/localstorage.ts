import { Injectable } from '@angular/core';

/**
 * Unified storage wrapper.
 *
 * Async methods are disabled (no-ops) — IndexedDB is banned from the boot
 * path because iOS corrupts it on PWA process kills. All data loads from
 * the API each session. Auth state uses the sync (localStorage) methods.
 */
@Injectable({ providedIn: 'root' })
export class Localstorage {
  public async init(): Promise<void> { }

  // --- Async — disabled to avoid iOS corruption issues ----------------------
  // Reads and writes are no-ops. Data loads from the API on each session.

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
