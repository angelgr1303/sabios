/**
 * The authenticated user as held in the auth state.
 *
 * Mirrors the backend `User` aggregate (see `SABIOS.md` — User context).
 */
export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  roles: string[];
  emailVerified?: boolean;
  emailNotificationsEnabled?: boolean;
  pushNotificationsEnabled?: boolean;
}

export function emptyUser(): User {
  return {
    id: '',
    email: '',
    displayName: '',
    roles: [],
    emailVerified: false,
    emailNotificationsEnabled: true,
    pushNotificationsEnabled: true,
  };
}

/** Convenience: does this user own a given role? */
export function hasRole(user: User | null | undefined, role: string): boolean {
  return !!user?.roles?.includes(role);
}

export function isAdmin(user: User | null | undefined): boolean {
  return hasRole(user, 'ROLE_ADMIN');
}

export function isRegularUser(user: User | null | undefined): boolean {
  return hasRole(user, 'ROLE_USER');
}
