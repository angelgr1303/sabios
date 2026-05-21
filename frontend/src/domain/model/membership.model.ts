import { uuid } from '@domain/function/uuid.helper';

export type MembershipRole = 'owner' | 'member';

export const MEMBERSHIP_ROLE = {
  OWNER: 'owner' as MembershipRole,
  MEMBER: 'member' as MembershipRole,
};

export type MembershipStatus = 'active' | 'left' | 'kicked';

export const MEMBERSHIP_STATUS = {
  ACTIVE: 'active' as MembershipStatus,
  LEFT: 'left' as MembershipStatus,
  KICKED: 'kicked' as MembershipStatus,
};

/**
 * One user's link to a league.
 *
 * Identified uniquely by `(leagueId, userId)` on the backend.
 */
export interface Membership {
  id: string;
  leagueId: string;
  userId: string;
  joinedAt: string;
  role: MembershipRole;
  status: MembershipStatus;
  displayName?: string;
}

export function emptyMembership(): Membership {
  return {
    id: uuid(),
    leagueId: '',
    userId: '',
    joinedAt: '',
    role: 'member',
    status: 'active',
  };
}

export function isOwner(m: Membership): boolean {
  return m.role === 'owner';
}

export function isActive(m: Membership): boolean {
  return m.status === 'active';
}
