import { SessionUser } from '@domain/model/auth/session-user.model';

/**
 * Internal `AuthStore` state.
 *
 * - `token` and `refreshToken` are the JWT pair (legacy field names — kept so
 *   the network layer doesn't need a churn). `accessToken` is exposed as a
 *   public alias from `AuthStore` for spec alignment.
 * - `me` is the authenticated user; `user` is the canonical accessor.
 * - `ready` flips to `true` after the synchronous localStorage hydration
 *   runs, so guards can distinguish "still booting" from "logged out".
 */
export interface AuthState {
  token: string | null;
  refreshToken: string | null;
  me: SessionUser | null;
  ready: boolean;
}

export function emptyAuthState(): AuthState {
  return { token: null, refreshToken: null, me: null, ready: false };
}
