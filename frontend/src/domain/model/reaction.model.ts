/**
 * A single emoji reaction placed by a user on another member's prediction.
 */
export interface Reaction {
  id: string;
  predictionId: string;
  userId: string;
  displayName: string;
  avatarUrl?: string;
  emoji: string;
}

/**
 * Reactions grouped by predictionId — the shape returned by the backend
 * `GET /user/reactions/{leagueId}/{matchId}` endpoint.
 */
export type ReactionsByPrediction = Record<string, Reaction[]>;
