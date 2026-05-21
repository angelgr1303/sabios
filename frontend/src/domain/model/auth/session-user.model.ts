/**
 * Legacy alias kept for backward compatibility with the original skeleton.
 *
 * New code should import `User` from `@domain/model/user.model`.
 *
 * The canonical authenticated-user shape now lives at `@domain/model/user.model`
 * (`User { id, email, displayName, avatarUrl?, roles: string[] }`). The legacy
 * `SessionUser.name` is mapped onto `displayName` so both APIs co-exist.
 */
import { User } from '@domain/model/user.model';

export type UserRole = 'ROLE_ADMIN' | 'ROLE_USER';

/** Legacy session-user shape. New code should use `User`. */
export interface SessionUser extends User {
  /** @deprecated Use `displayName`. */
  name?: string;
}

export function emptySessionUser(): SessionUser {
  return {
    id: '',
    email: '',
    displayName: '',
    name: '',
    roles: [],
  };
}

/** Adapter: builds a legacy `SessionUser` from a canonical `User`. */
export function sessionUserFromUser(user: User): SessionUser {
  return { ...user, name: user.displayName };
}
