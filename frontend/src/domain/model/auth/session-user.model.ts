export type UserRole = 'ROLE_ADMIN' | 'ROLE_USER';

/** The authenticated user for the current session. */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  roles: UserRole[];
}

export function emptySessionUser(): SessionUser {
  return { id: '', email: '', name: '', roles: [] };
}
