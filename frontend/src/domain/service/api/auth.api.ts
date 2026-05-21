import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { AuthStore } from '@domain/store/auth/auth.store';
import { SessionUser } from '@domain/model/auth/session-user.model';
import { Login } from '@domain/command/auth/login.command';

export interface LoginResponse {
  token: string;
  refreshToken: string;
  me: SessionUser;
}

/**
 * Auth API service.
 *
 * Follows the standard pattern: mutation methods call `ApiClient`, save
 * results into `AuthStore`, and expose reactive selectors from the store.
 */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(AuthStore);

  // --- Observable selectors (re-exported from the store) -------------------

  public me$(): Observable<SessionUser | null> {
    return this.store.me$;
  }

  public isAuthenticated$(): Observable<boolean> {
    return this.store.isAuthenticated$;
  }

  // --- Mutations -------------------------------------------------------------

  public async login(command: Login): Promise<void> {
    const response = await this.api.post<LoginResponse>('/auth/login', command);
    this.store.saveToken({ token: response.token, refreshToken: response.refreshToken });
    this.store.saveMe(response.me);
    this.store.snapshot();
  }

  public async logout(): Promise<void> {
    this.store.reset();
    this.store.snapshot();
  }

  public async refreshToken(): Promise<string> {
    const refreshToken = this.store.syncRefreshToken();
    if (!refreshToken) throw new Error('No refresh token');

    const response = await this.api.post<LoginResponse>('/auth/refresh', { refreshToken });
    this.store.saveToken({ token: response.token, refreshToken: response.refreshToken });
    this.store.snapshot();
    return response.token;
  }

  public async fetchMe(): Promise<void> {
    const me = await this.api.get<SessionUser>('/auth/me');
    this.store.saveMe(me);
    this.store.snapshot();
  }
}
