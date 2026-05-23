/**
 * One row of a league leaderboard. Projection — not an aggregate.
 *
 * The composite key is `(leagueId, userId)`. We expose the same value as
 * `id` so the entity satisfies the `HasId` contract used by the generic
 * array helpers.
 */
export interface LeaderboardEntry {
  /** Composite ID: `${leagueId}:${userId}` — for `HasId` compatibility. */
  id: string;
  leagueId: string;
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  points: number;
  position: number;
  /** Points delta from the last matchday (optional — only present after 2+ matchdays). */
  lastDelta?: number;
}

export function emptyLeaderboardEntry(): LeaderboardEntry {
  return {
    id: '',
    leagueId: '',
    userId: '',
    displayName: '',
    points: 0,
    position: 0,
  };
}

/** Build the composite id given the league + user. */
export function leaderboardId(leagueId: string, userId: string): string {
  return `${leagueId}:${userId}`;
}

/** Ensures an incoming raw row has the synthetic id populated. */
export function withLeaderboardId(row: Omit<LeaderboardEntry, 'id'> & Partial<Pick<LeaderboardEntry, 'id'>>): LeaderboardEntry {
  return {
    ...row,
    id: row.id ?? leaderboardId(row.leagueId, row.userId),
  };
}
