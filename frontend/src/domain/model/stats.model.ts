export interface UserStats {
  totalPredictions: number;
  hitRate: number;
  totalPoints: number;
  bestPosition: number | null;
  currentStreak: number;
  longestStreak: number;
}

export interface UserLeagueStats {
  leagueId: string;
  leagueName: string;
  points: number;
  position: number;
  predictions: number;
  hitRate: number;
  pointsHistory: { matchday: string; points: number }[];
}
