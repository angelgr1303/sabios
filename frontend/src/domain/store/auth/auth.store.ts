import { Injectable } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';

import { AuthState, emptyAuthState } from './auth.state';
import { SessionUser } from '@domain/model/auth/session-user.model';

const NAMESPACE = '__auth__';

/**
 * Auth state store.
 *
 * Uses **synchronous localStorage** (not IndexedDB) because auth must be
 * instantly available on page reload, before the async IndexedDB is ready.
 *
 * Exposes `syncMe()` and `syncToken()` for synchronous reads — used by
 * `ApiClient`, `RouteGenerator`, and `JwtInterceptor` where observables
 * are not practical.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore extends ComponentStore<AuthState> {
  constructor() {
    super(emptyAuthState());
    this.restore();
  }

  // --- Selectors -------------------------------------------------------------

  public readonly me$: Observable<SessionUser | null> = this.select((state) => state.me);
  public readonly token$: Observable<string | null> = this.select((state) => state.token);
  public readonly isAuthenticated$: Observable<boolean> = this.select((state) => !!state.token);

  // --- Sync reads ------------------------------------------------------------

  public syncMe(): SessionUser | null {
    return this.get().me;
  }

  public syncToken(): string | null {
    return this.get().token;
  }

  public syncRefreshToken(): string | null {
    return this.get().refreshToken;
  }

  public syncHasRole(role: string): boolean {
    return this.get().me?.roles?.includes(role as 'ROLE_ADMIN' | 'ROLE_USER') ?? false;
  }

  // --- Updaters --------------------------------------------------------------

  public readonly saveToken = this.updater<{ token: string; refreshToken: string }>(
    (state, payload) => ({ ...state, ...payload }),
  );

  public readonly saveMe = this.updater<SessionUser>((state, me) => ({ ...state, me }));

  public readonly reset = this.updater<void>(() => emptyAuthState());

  // --- Persistence -----------------------------------------------------------

  public snapshot(): void {
    const state = this.get();
    try {
      localStorage.setItem(NAMESPACE, JSON.stringify(state));
    } catch {
      // storage quota exceeded — ignore.
    }
  }

  private restore(): void {
    try {
      const raw = localStorage.getItem(NAMESPACE);
      if (raw) this.setState(JSON.parse(raw));
    } catch {
      // corrupt state — start clean.
    }
  }
}
