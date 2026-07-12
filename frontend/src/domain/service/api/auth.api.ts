import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { RouteGenerator } from '../network/route-generator.service';
import { AuthStore } from '@domain/store/auth/auth.store';
import { LeagueStore } from '@domain/store/league.store';
import { MembershipStore } from '@domain/store/membership.store';
import { PredictionStore } from '@domain/store/prediction.store';
import { EntitlementStore } from '@domain/store/entitlement.store';
import { LeaderboardStore } from '@domain/store/leaderboard.store';
import { UserStore } from '@domain/store/user.store';
import { User } from '@domain/model/user.model';
import { LoginUser, RegisterUser } from '@domain/command/auth.command';

/**
 * Tokens + user returned by `/auth/register` and `/auth/login`.
 *
 * Both `accessToken` and the legacy `token` are accepted from the backend
 * payload so the frontend works against either response shape.
 */
export interface AuthResponse {
  accessToken?: string;
  refreshToken: string;
  user?: User;

  // Legacy / alternate field names — accepted on parse, not emitted.
  token?: string;
  me?: User;
}

/**
 * Auth API service.
 *
 * Drives the auth store: persists tokens + user, exposes selectors, and
 * handles refresh.
 *
 * Routes:
 *  - `POST /auth/register`
 *  - `POST /auth/login`
 *  - `POST /auth/refresh`
 *  - `POST /auth/logout`
 */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(AuthStore);
  private readonly userStore = inject(UserStore);
  private readonly leagueStore = inject(LeagueStore);
  private readonly membershipStore = inject(MembershipStore);
  private readonly predictionStore = inject(PredictionStore);
  private readonly entitlementStore = inject(EntitlementStore);
  private readonly leaderboardStore = inject(LeaderboardStore);

  // --- Observable selectors -------------------------------------------------

  public user$(): Observable<User | null> {
    return this.store.user$;
  }

  /** @deprecated Use `user$()`. */
  public me$(): Observable<User | null> {
    return this.store.me$ as Observable<User | null>;
  }

  public isAuthenticated$(): Observable<boolean> {
    return this.store.isAuthenticated$;
  }

  public ready$(): Observable<boolean> {
    return this.store.ready$;
  }

  // --- Mutations ------------------------------------------------------------

  public async register(command: RegisterUser): Promise<void> {
    const response = await this.api.post<AuthResponse>('/auth/register', command);
    this.persist(response);
  }

  public async login(command: LoginUser): Promise<void> {
    const response = await this.api.post<AuthResponse>('/auth/login', command);
    this.persist(response);
  }

  public async loginWithGoogle(idToken: string): Promise<void> {
    const response = await this.api.post<AuthResponse>('/auth/google', { idToken });
    this.persist(response);
  }

  /** Sign in with Apple: el backend verifica el identityToken contra el JWKS
   *  de Apple. `displayName` solo viaja en la primera autorización. */
  public async loginWithApple(identityToken: string, displayName: string | null): Promise<void> {
    const response = await this.api.post<AuthResponse>('/auth/apple', { identityToken, displayName });
    this.persist(response);
  }

  public async refresh(): Promise<string> {
    const refreshToken = this.store.syncRefreshToken();
    if (!refreshToken) throw new Error('No refresh token');
    const response = await this.api.post<AuthResponse>('/auth/refresh', { refreshToken });
    this.persist(response);
    return this.tokenOf(response);
  }

  /** Compat alias used by the JWT interceptor. */
  public async refreshToken(): Promise<string> {
    return await this.refresh();
  }

  public async logout(): Promise<void> {
    try {
      const refreshToken = this.store.syncRefreshToken();
      await this.api.post('/auth/logout', refreshToken ? { refreshToken } : {});
    } catch {
      // best-effort — the local reset still happens.
    }
    this.store.reset();
    this.store.snapshot();

    // Clear ngsw caches to prevent stale authenticated data on shared devices.
    if ('caches' in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k.startsWith('ngsw')).map(k => caches.delete(k)));
      } catch {
        // best-effort — cache API may be unavailable.
      }
    }
  }

  /**
   * Public — POSTs the user's email so the backend can issue a reset token.
   * The response is intentionally generic so we never leak which addresses
   * exist in the DB. Always resolves successfully unless the network errors.
   */
  public async forgotPassword(email: string): Promise<void> {
    await this.api.post('/auth/forgot-password', { email });
  }

  /**
   * Public — consumes a password-reset token and sets a new password.
   * Throws on invalid/expired tokens or sub-8-char passwords (the backend
   * validates and returns a 400/422 the caller can surface).
   */
  public async resetPassword(token: string, newPassword: string): Promise<void> {
    await this.api.post('/auth/reset-password', { token, newPassword });
  }

  /**
   * Public — consumes a magic-link email-verification token. On success the
   * caller's email is marked verified server-side; the FE should re-fetch
   * `/user/me` (or rely on the next login) to refresh the local user.
   */
  public async verifyEmail(token: string): Promise<void> {
    // POST with token in body (not query param) so it doesn't leak into proxy
    // access logs. See backend AuthController.verifyEmail.
    await this.api.post('/auth/verify-email', { token });
  }

  /**
   * Auth-required — asks the backend to email a fresh verification link.
   * Used by the in-app banner that nags the user until they confirm.
   */
  public async resendVerification(): Promise<void> {
    await this.api.post('/auth/resend-verification', {});
  }

  // --- Internals ------------------------------------------------------------

  private persist(response: AuthResponse): void {
    const accessToken = this.tokenOf(response);
    const newUser = response.user ?? response.me;
    const previousUser = this.store.syncUser();
    // If the incoming user differs from the one previously cached, evict
    // every per-user store so we never bleed leagues/predictions/etc. from
    // a previously-logged-in account into the new session.
    if (newUser && previousUser && newUser.id !== previousUser.id) {
      this.resetPerUserStores();
    }
    this.store.saveTokens({ accessToken, refreshToken: response.refreshToken });
    if (newUser) {
      if (newUser.avatarUrl && !newUser.avatarUrl.startsWith('http')) {
        newUser.avatarUrl = `${RouteGenerator.host()}${newUser.avatarUrl}`;
      }
      this.store.saveUser(newUser);
    }
    this.store.markReady();
    this.store.snapshot();
  }

  private resetPerUserStores(): void {
    this.userStore.reset();
    this.leagueStore.reset();
    this.membershipStore.reset();
    this.predictionStore.reset();
    this.entitlementStore.reset();
    this.leaderboardStore.reset();
    this.leagueStore.snapshot();
    this.predictionStore.snapshot();
    this.entitlementStore.snapshot();
  }

  private tokenOf(response: AuthResponse): string {
    return response.accessToken ?? response.token ?? '';
  }
}
