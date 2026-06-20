import { uuid } from '@domain/function/uuid.helper';

/** Pricing tier of a league. Free = 5 members; PRO = 10 members; PLATINUM = unlimited. */
export type LeagueTier = 'free' | 'pro' | 'platinum';

export const LEAGUE_TIER = {
  FREE: 'free' as LeagueTier,
  PRO: 'pro' as LeagueTier,
  PLATINUM: 'platinum' as LeagueTier,
};

export const FREE_TIER_MAX_MEMBERS = 5;
export const PRO_TIER_MAX_MEMBERS = 10;
export const PLATINUM_TIER_MAX_MEMBERS = 99999;

/**
 * Competition a league is bound to. `WC` = World Cup (legacy default, group
 * stage + knockout). `PD` = LaLiga (round-robin jornadas). `CL` = Champions
 * (league phase + knockout). String-literal union, never a TS enum.
 */
export type CompetitionCode = 'WC' | 'PD' | 'CL';

export const COMPETITION = {
  WORLD_CUP: 'WC' as CompetitionCode,
  LALIGA: 'PD' as CompetitionCode,
  CHAMPIONS: 'CL' as CompetitionCode,
};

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
  crestImageUrl?: string;
  /**
   * PLATINUM host reopen flags. When `true`, members may edit those predictions
   * again and others' picks stay hidden until the host closes them again.
   * Default `false` (closed) — driven by the league-detail read model, never assumed.
   */
  globalsReopened?: boolean;
  groupsReopened?: boolean;
  /**
   * Competition this league is bound to. Absent on legacy read models → treat
   * as World Cup (`WC`). Immutable after creation.
   */
  competitionCode?: CompetitionCode;
  /**
   * Whether the in-game coin economy (SabiCoins + power-ups) is enabled for this
   * league. Default `false` (off) — fail-safe; World Cup leagues never enable it
   * unless the owner explicitly turns it on.
   */
  coinsEnabled?: boolean;
  /**
   * Number of season tramos (mini-leagues) the season is split into: 1 = none
   * (single full-season leaderboard), 3 or 4. Club-only; World Cup leagues are
   * always 1. Absent on legacy read models → treat as 1. Editable only BEFORE
   * the season starts (the backend rejects changes once it has kicked off).
   */
  splits?: number;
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
  return !!league && (league.tier === 'pro' || league.tier === 'platinum');
}

export function isPlatinum(league: League | null | undefined): boolean {
  return !!league && league.tier === 'platinum';
}

export function isFree(league: League | null | undefined): boolean {
  return !!league && league.tier === 'free';
}

/** Returns the configured cap for a tier (free=5, pro=30, platinum=unlimited). */
export function maxMembersForTier(tier: LeagueTier): number {
  if (tier === 'platinum') return PLATINUM_TIER_MAX_MEMBERS;
  if (tier === 'pro') return PRO_TIER_MAX_MEMBERS;
  return FREE_TIER_MAX_MEMBERS;
}

/** Competition the league is bound to, defaulting to World Cup for legacy rows. */
export function competitionOf(league: League | null | undefined): CompetitionCode {
  return league?.competitionCode ?? 'WC';
}

/** True for World Cup leagues (group stage + per-match locking). */
export function isWorldCup(league: League | null | undefined): boolean {
  return competitionOf(league) === 'WC';
}

/**
 * True for club competitions (PD/CL) that use fantasy-style jornada locking
 * (predictions close at the start of the matchday, not per match).
 */
export function isFantasyLocked(league: League | null | undefined): boolean {
  const code = competitionOf(league);
  return code === 'PD' || code === 'CL';
}

/** True when the coin economy (SabiCoins + power-ups) is enabled for this league. */
export function coinsEnabled(league: League | null | undefined): boolean {
  return !!league?.coinsEnabled;
}

/**
 * Number of season tramos for a league, normalised: club leagues with a valid
 * stored value (3 or 4) keep it, everything else (World Cup, legacy, absent) is
 * 1 (single full-season window).
 */
export function splitsOf(league: League | null | undefined): number {
  if (!isFantasyLocked(league)) return 1;
  const s = league?.splits;
  return s === 3 || s === 4 ? s : 1;
}

/** True when the league is split into more than one tramo (so a tramo selector is shown). */
export function hasTramos(league: League | null | undefined): boolean {
  return splitsOf(league) > 1;
}

/** Allowed split choices offered in the create wizard / settings (club leagues only). */
export const SPLIT_CHOICES: number[] = [1, 3, 4];
