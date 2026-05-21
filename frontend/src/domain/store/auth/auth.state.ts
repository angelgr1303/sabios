import { SessionUser } from '@domain/model/auth/session-user.model';

export interface AuthState {
  token: string | null;
  refreshToken: string | null;
  me: SessionUser | null;
}

export function emptyAuthState(): AuthState {
  return { token: null, refreshToken: null, me: null };
}
