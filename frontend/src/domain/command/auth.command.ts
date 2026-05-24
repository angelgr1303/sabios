/**
 * Auth-related POST bodies. Mirror the `/api/v1/auth/*` routes on the backend.
 */

export interface RegisterUser {
  email: string;
  password: string;
  displayName: string;
}

export function emptyRegisterUser(): RegisterUser {
  return { email: '', password: '', displayName: '' };
}

export interface LoginUser {
  email: string;
  password: string;
}

export function emptyLoginUser(): LoginUser {
  return { email: '', password: '' };
}

export interface GoogleLogin {
  idToken: string;
}

export interface RefreshAccessToken {
  refreshToken: string;
}

export function emptyRefreshAccessToken(): RefreshAccessToken {
  return { refreshToken: '' };
}
