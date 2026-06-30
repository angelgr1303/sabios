import { Injectable, inject } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { AuthState, emptyAuthState } from './auth.state';
import { SessionUser } from '@domain/model/auth/session-user.model';
import { User } from '@domain/model/user.model';
import { PlatformService } from '@domain/service/platform/platform.service';
import { SecureAuthStorage } from '@domain/service/storage/secure-auth-storage';

const NAMESPACE = '__sabios_auth__';

/**
 * Auth state store.
 *
 * Uses **synchronous localStorage** (not IndexedDB) because auth must be
 * instantly available on page reload, before the async IndexedDB is ready.
 *
 * Exposes `syncMe() / syncUser() / syncToken()` for synchronous reads — used
 * by `ApiClient`, `RouteGenerator`, and `JwtInterceptor` where observables
 * are not practical.
 *
 * Public surface:
 *  - `user$`, `accessToken$`, `refreshToken$`, `isAuthenticated$`, `ready$`
 *  - `syncUser()`, `syncToken()`, `syncRefreshToken()`, `syncHasRole(role)`
 *  - `saveTokens({accessToken, refreshToken})`, `saveUser(user)`, `reset()`
 *  - `snapshot()` (write to localStorage), `restore()` (read from localStorage)
 *
 * Backward-compat aliases (from the original skeleton):
 *  - `me$`, `token$`, `saveToken({token, refreshToken})`, `saveMe(me)`
 *  - `syncMe()`, `isAuthenticated$`
 */
@Injectable({ providedIn: 'root' })
export class AuthStore extends ComponentStore<AuthState> {
  private readonly platform = inject(PlatformService);
  private readonly secure = inject(SecureAuthStorage);

  constructor() {
    super(emptyAuthState());
    this.restore();
  }

  // --- Canonical selectors --------------------------------------------------

  public readonly user$: Observable<User | null> = this.select((state) =>
    state.me as User | null,
  );

  public readonly accessToken$: Observable<string | null> = this.select(
    (state) => state.token,
  );

  public readonly refreshToken$: Observable<string | null> = this.select(
    (state) => state.refreshToken,
  );

  public readonly isAuthenticated$: Observable<boolean> = this.select(
    (state) => !!state.token && !!state.me,
  );

  public readonly ready$: Observable<boolean> = this.select((state) => state.ready);

  // --- Legacy aliases (kept for skeleton compatibility) ---------------------

  /** @deprecated Use `user$`. */
  public readonly me$: Observable<SessionUser | null> = this.select((state) => state.me);

  /** @deprecated Use `accessToken$`. */
  public readonly token$: Observable<string | null> = this.select((state) => state.token);

  // --- Sync reads -----------------------------------------------------------

  public syncUser(): User | null {
    return this.get().me as User | null;
  }

  /** @deprecated Use `syncUser()`. */
  public syncMe(): SessionUser | null {
    return this.get().me;
  }

  public syncToken(): string | null {
    return this.get().token;
  }

  /** Alias for spec alignment. */
  public syncAccessToken(): string | null {
    return this.get().token;
  }

  public syncRefreshToken(): string | null {
    return this.get().refreshToken;
  }

  public syncHasRole(role: string): boolean {
    return this.get().me?.roles?.includes(role) ?? false;
  }

  public getCurrentRole(): string | null {
    const roles = this.get().me?.roles ?? [];
    if (roles.includes('ROLE_ADMIN')) return 'ROLE_ADMIN';
    if (roles.includes('ROLE_USER')) return 'ROLE_USER';
    return null;
  }

  /** Sync snapshot of the full state — used by the auth guards. */
  public snapshotState(): AuthState {
    return this.get();
  }

  /** Sync `byId$` analogue for a User: emits the current user filtered by id. */
  public userById$(id: string): Observable<User | null> {
    return this.user$.pipe(map((u) => (u && u.id === id ? u : null)));
  }

  // --- Updaters -------------------------------------------------------------

  public readonly saveTokens = this.updater<{ accessToken: string; refreshToken: string }>(
    (state, payload) => ({
      ...state,
      token: payload.accessToken,
      refreshToken: payload.refreshToken,
    }),
  );

  /** @deprecated Use `saveTokens({accessToken, refreshToken})`. */
  public readonly saveToken = this.updater<{ token: string; refreshToken: string }>(
    (state, payload) => ({ ...state, ...payload }),
  );

  public readonly saveUser = this.updater<User>((state, user) => ({
    ...state,
    me: { ...user, name: user.displayName } as SessionUser,
  }));

  /** @deprecated Use `saveUser(user)`. */
  public readonly saveMe = this.updater<SessionUser>((state, me) => ({ ...state, me }));

  public readonly markReady = this.updater<void>((state) => ({ ...state, ready: true }));

  public readonly reset = this.updater<void>(() => ({ ...emptyAuthState(), ready: true }));

  public readonly clearAccessToken = this.updater<void>((state) => ({
    ...state,
    token: null,
  }));

  // --- Persistence ----------------------------------------------------------

  public snapshot(): void {
    const state = this.get();
    const json = JSON.stringify(state);
    if (this.platform.isNative) {
      // Native: the auth blob (JWT + refresh token) lives in the OS Keychain /
      // Keystore, never in localStorage. Fire-and-forget — persistence must not
      // block callers, and in-memory state is already updated. Also strip any
      // stale localStorage copy left by an older build.
      void this.secure.write(NAMESPACE, json);
      try { localStorage.removeItem(NAMESPACE); } catch { /* ignore */ }
      return;
    }
    try {
      localStorage.setItem(NAMESPACE, json);
    } catch {
      // storage quota exceeded — ignore.
    }
  }

  /**
   * Synchronous restore from localStorage. Web only — on native localStorage
   * holds no token, so we mark ready and let {@link hydrateSecure} (awaited in
   * the bootstrap APP_INITIALIZER, before any guard runs) load the Keychain
   * blob into memory.
   */
  private restore(): void {
    if (this.platform.isNative) {
      this.markReady();
      return;
    }
    try {
      const raw = localStorage.getItem(NAMESPACE);
      if (raw) {
        const parsed = JSON.parse(raw) as AuthState;
        this.setState({ ...emptyAuthState(), ...parsed, ready: true });
        return;
      }
    } catch {
      // corrupt state — start clean.
    }
    this.markReady();
  }

  /**
   * Native-only: load the auth blob from secure storage into memory. Awaited
   * from `SabiosBootstrap.bootstrap()` so the JWT is present before the router
   * evaluates guards. No-op on web.
   */
  public async hydrateSecure(): Promise<void> {
    if (!this.platform.isNative) return;
    try {
      const raw = await this.secure.read(NAMESPACE);
      if (raw) {
        const parsed = JSON.parse(raw) as AuthState;
        this.setState({ ...emptyAuthState(), ...parsed, ready: true });
        return;
      }
    } catch {
      // corrupt/unavailable — start clean.
    }
    this.markReady();
  }
}
