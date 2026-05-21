import { uuid } from '@domain/function/uuid.helper';

/** Pricing tier of a league. Free = 8 members; PRO = 50 members + extra predictions. */
export type LeagueTier = 'free' | 'pro';

export const LEAGUE_TIER = {
  FREE: 'free' as LeagueTier,
  PRO: 'pro' as LeagueTier,
};

export const FREE_TIER_MAX_MEMBERS = 8;
export const PRO_TIER_MAX_MEMBERS = 50;

/**
 * A private "peña" — a group of friends sharing predictions for the tournament.
 *
 * Mirrors `core/league/League` on the backend.
 */
export interface League {
  id: string;
  name: string;
  ownerUserId: string;
  inviteCode: string;
  tier: LeagueTier;
  maxMembers: number;
  crestEmoji?: string;
  bannerColor?: string;
  motto?: string;
}

export function emptyLeague(): League {
  return {
    id: uuid(),
    name: '',
    ownerUserId: '',
    inviteCode: '',
    tier: 'free',
    maxMembers: FREE_TIER_MAX_MEMBERS,
  };
}

export function isPro(league: League | null | undefined): boolean {
  return !!league && league.tier === 'pro';
}

export function isFree(league: League | null | undefined): boolean {
  return !!league && league.tier === 'free';
}

/** Returns the configured cap for a tier (free=8, pro=50). */
export function maxMembersForTier(tier: LeagueTier): number {
  return tier === 'pro' ? PRO_TIER_MAX_MEMBERS : FREE_TIER_MAX_MEMBERS;
}
