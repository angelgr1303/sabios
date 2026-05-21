import { User } from './user.model';

/**
 * Auth state held synchronously in `AuthStore` (localStorage-backed).
 *
 * `ready` becomes true once the store has been hydrated from localStorage so
 * guards can distinguish "still booting" from "logged out".
 */
export interface AuthState {
  accessToken?: string;
  refreshToken?: string;
  user?: User;
  ready: boolean;
}

export function emptyAuthState(): AuthState {
  return { ready: false };
}

export function isAuthenticated(state: AuthState): boolean {
  return !!state.accessToken && !!state.user;
}
