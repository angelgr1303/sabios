/**
 * Chart-ready leaderboard history returned by the backend.
 */
export interface LeaderboardHistory {
  matchdays: string[];
  members: LeaderboardHistoryMember[];
}

export interface LeaderboardHistoryMember {
  userId: string;
  displayName: string;
  positions: number[];
  points: number[];
}
