import { uuid } from '@domain/function/uuid.helper';
import { serverTime } from '@domain/function/date.helper';

export type MatchStatus =
  | 'scheduled'
  | 'live'
  | 'finished'
  | 'postponed'
  | 'cancelled';

export const MATCH_STATUS = {
  SCHEDULED: 'scheduled' as MatchStatus,
  LIVE: 'live' as MatchStatus,
  FINISHED: 'finished' as MatchStatus,
  POSTPONED: 'postponed' as MatchStatus,
  CANCELLED: 'cancelled' as MatchStatus,
};

export type MatchStage =
  | 'group'
  | 'round_of_32'
  | 'round_of_16'
  | 'quarter'
  | 'semi'
  | 'final';

export const MATCH_STAGE = {
  GROUP: 'group' as MatchStage,
  ROUND_OF_32: 'round_of_32' as MatchStage,
  ROUND_OF_16: 'round_of_16' as MatchStage,
  QUARTER: 'quarter' as MatchStage,
  SEMI: 'semi' as MatchStage,
  FINAL: 'final' as MatchStage,
};

/** A single tournament fixture. Read-mostly — populated by ingestion. */
export interface Match {
  id: string;
  externalId: string;
  /** Competition this fixture belongs to (WC | PD | CL). Absent → treat as WC. */
  competitionCode?: string;
  matchday: string;
  /** football-data season id — las claves de jornada (MD1..) se repiten cada temporada. */
  seasonId?: number | null;
  stage: MatchStage;
  homeTeamId: string;
  awayTeamId: string;
  homeGoals?: number;
  awayGoals?: number;
  kickoffAt: string;
  status: MatchStatus;
  winnerTeamId?: string;
  /** Total yellow + red cards in the match (set after finish by ingestion). */
  totalCards?: number;
  /** MOTM player id (set after finish by ingestion). */
  motmPlayerId?: string;
  /** Player ids who scored in the match (admin-resolved after finish). */
  scorerPlayerIds?: string[];
  /** Player ids who assisted in the match (admin-resolved after finish). */
  assisterPlayerIds?: string[];
}

export function emptyMatch(): Match {
  return {
    id: uuid(),
    externalId: '',
    matchday: '',
    stage: 'group',
    homeTeamId: '',
    awayTeamId: '',
    kickoffAt: '',
    status: 'scheduled',
  };
}

export function isFinished(m: Match): boolean {
  return m.status === 'finished';
}

export function isLive(m: Match): boolean {
  return m.status === 'live';
}

export function isScheduled(m: Match): boolean {
  return m.status === 'scheduled';
}

/**
 * A match is "locked" for predictions when:
 *  - its status is anything other than `scheduled`, OR
 *  - its kickoff time has passed.
 */
export function isLocked(m: Match, now: Date | string | number = new Date()): boolean {
  if (m.status !== 'scheduled') return true;
  const kickoff = serverTime(m.kickoffAt);
  const stamp = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return stamp >= kickoff;
}

/** True if both scores are set (used by score-related views). */
export function hasScore(m: Match): boolean {
  return m.homeGoals !== undefined && m.awayGoals !== undefined;
}
