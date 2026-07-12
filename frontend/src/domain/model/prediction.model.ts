import { uuid } from '@domain/function/uuid.helper';

/**
 * Tag identifying which kind of prediction is being made. Mirrors the
 * `Prediction.type` value object on the backend.
 *
 * Free-tier types:
 *  - `match_exact`           — exact score for a single fixture
 *  - `group_winner`          — 1st & 2nd of a group
 *  - `tournament_winner`     — overall champion
 *  - `top_scorer`            — Pichichi
 *  - `final_matchup`         — pair of finalists (order-independent)
 *  - `top_scorer_team`       — team of the eventual Pichichi
 *
 * PRO-tier extras:
 *  - `mvp`                   — Balón de Oro
 *  - `golden_glove`          — best goalkeeper
 *  - `best_young_player`     — best young player (formerly revelation_team)
 *  - `top_assister`          — top assist provider
 *  - `group_third`           — 3rd place of a group
 *  - `semifinalists`         — four semi-finalist teams
 *
 * PLATINUM-only:
 *  - `third_place`           — 3rd place team
 *  - `silver_ball`           — 2nd best player (Balón de Plata)
 *  - `match_cards`           — predict card range for a match
 *  - `match_mvp`             — predict MOTM player for a match
 *  - `match_scorer`          — predict a goalscorer for a match
 *  - `match_assister`        — predict an assist provider for a match
 *  - `final_score`           — exact score of the final (home/away)
 *
 * Club competition (LaLiga / Champions) season-long globals:
 *  - `league_winner`         — FREE — league champion
 *  - `league_runner_up`      — FREE — 2nd in the final table
 *  - `league_third`          — PRO — 3rd in the final table
 *  - `league_europa`         — PRO — teams qualified to Europa League (up to 2)
 *  - `league_conference`     — PLATINUM — team qualified to Conference League (1)
 *  - `league_relegation`     — PRO — 3 relegated teams
 *  - `league_table`          — PLATINUM — full ordered final standings
 *  - `coach_sacked`          — PLATINUM — first coach to be sacked (payload `{ teamId }`)
 *  - `month_mvp`             — PLATINUM — player of the month (payload `{ playerId }`,
 *                              `targetId` = month key "YYYY-MM" → one pick per month)
 *  (Pichichi reuses `top_scorer`, Zamora reuses `golden_glove`, máximo
 *   asistente reuses `top_assister`.)
 */
export type PredictionType =
  | 'match_exact'
  | 'group_winner'
  | 'group_third'
  | 'tournament_winner'
  | 'top_scorer'
  | 'mvp'
  | 'golden_glove'
  | 'best_young_player'
  | 'top_assister'
  | 'match_cards'
  | 'match_mvp'
  | 'match_scorer'
  | 'match_assister'
  | 'final_matchup'
  | 'top_scorer_team'
  | 'semifinalists'
  | 'third_place'
  | 'silver_ball'
  | 'final_score'
  | 'league_winner'
  | 'league_runner_up'
  | 'league_third'
  | 'league_europa'
  | 'league_conference'
  | 'league_relegation'
  | 'league_table'
  | 'coach_sacked'
  | 'month_mvp'
  | 'match_extra_time_winner'
  | 'match_penalty_winner';

export const PREDICTION_TYPE = {
  MATCH_EXACT: 'match_exact' as PredictionType,
  GROUP_WINNER: 'group_winner' as PredictionType,
  GROUP_THIRD: 'group_third' as PredictionType,
  TOURNAMENT_WINNER: 'tournament_winner' as PredictionType,
  TOP_SCORER: 'top_scorer' as PredictionType,
  MVP: 'mvp' as PredictionType,
  GOLDEN_GLOVE: 'golden_glove' as PredictionType,
  BEST_YOUNG_PLAYER: 'best_young_player' as PredictionType,
  TOP_ASSISTER: 'top_assister' as PredictionType,
  MATCH_CARDS: 'match_cards' as PredictionType,
  MATCH_MVP: 'match_mvp' as PredictionType,
  MATCH_SCORER: 'match_scorer' as PredictionType,
  MATCH_ASSISTER: 'match_assister' as PredictionType,
  FINAL_MATCHUP: 'final_matchup' as PredictionType,
  TOP_SCORER_TEAM: 'top_scorer_team' as PredictionType,
  SEMIFINALISTS: 'semifinalists' as PredictionType,
  THIRD_PLACE: 'third_place' as PredictionType,
  SILVER_BALL: 'silver_ball' as PredictionType,
  FINAL_SCORE: 'final_score' as PredictionType,
  LEAGUE_WINNER: 'league_winner' as PredictionType,
  LEAGUE_RUNNER_UP: 'league_runner_up' as PredictionType,
  LEAGUE_THIRD: 'league_third' as PredictionType,
  LEAGUE_EUROPA: 'league_europa' as PredictionType,
  LEAGUE_CONFERENCE: 'league_conference' as PredictionType,
  LEAGUE_RELEGATION: 'league_relegation' as PredictionType,
  LEAGUE_TABLE: 'league_table' as PredictionType,
  COACH_SACKED: 'coach_sacked' as PredictionType,
  MONTH_MVP: 'month_mvp' as PredictionType,
  MATCH_EXTRA_TIME_WINNER: 'match_extra_time_winner' as PredictionType,
  MATCH_PENALTY_WINNER: 'match_penalty_winner' as PredictionType,
};

/** Prediction types reserved for PRO (or PLATINUM) leagues. */
export const PRO_ONLY_PREDICTION_TYPES: PredictionType[] = [
  'mvp',
  'golden_glove',
  'best_young_player',
  'top_assister',
  'group_third',
  'semifinalists',
  // Club competition PRO globals (league_winner + league_runner_up stay FREE).
  'league_third',
  'league_europa',
  'league_relegation',
  // PLATINUM-only globals, but — like the others — also pro+ gated so they
  // stay locked in FREE leagues.
  'league_conference',
  'league_table',
  // Club competition season props (quick wins) — PLATINUM, pro+ gated.
  'coach_sacked',
  'month_mvp',
  // Knockout extra-time winner — PRO+ unlock (only when 90' draw predicted).
  'match_extra_time_winner',
];

/** Prediction types reserved for PLATINUM leagues only.
 *  PRO leagues see them locked with a "Upgrade to PLATINUM" upsell. */
export const PLATINUM_ONLY_PREDICTION_TYPES: PredictionType[] = [
  'third_place',
  'silver_ball',
  'match_cards',
  'match_mvp',
  'match_scorer',
  'match_assister',
  'final_score',
  // Club competition PLATINUM globals + season props.
  'league_conference',
  'league_table',
  'coach_sacked',
  'month_mvp',
  // Knockout penalty-shootout winner — PLATINUM-only (only when 90' draw predicted).
  'match_penalty_winner',
];

export function isProOnly(type: PredictionType): boolean {
  return PRO_ONLY_PREDICTION_TYPES.includes(type);
}

export function isPlatinumOnly(type: PredictionType): boolean {
  return PLATINUM_ONLY_PREDICTION_TYPES.includes(type);
}

// --- Payload shapes (one per prediction type) -------------------------------

export interface MatchExactPayload {
  matchId: string;
  homeGoals: number;
  awayGoals: number;
}

export interface GroupWinnerPayload {
  groupKey: string;
  firstTeamId: string;
  secondTeamId: string;
}

/**
 * PRO/PLATINUM 3rd-place predictor. The backend scoring rule
 * `group_winner_3rd_correct` (default 2 pts) keys off this payload.
 */
export interface GroupThirdPayload {
  groupKey: string;
  teamId: string;
}

export interface TournamentWinnerPayload {
  teamId: string;
}

export interface TopScorerPayload {
  playerId: string;
}

export interface MvpPayload {
  playerId: string;
}

export interface GoldenGlovePayload {
  playerId: string;
}

export interface BestYoungPlayerPayload {
  playerId: string;
}

export interface TopAssisterPayload {
  playerId: string;
}

export interface MatchMvpPayload {
  matchId: string;
  playerId: string;
}

/** PLATINUM — predict a goalscorer for a match (wins if the player scores). */
export interface MatchScorerPayload {
  matchId: string;
  playerId: string;
}

/** PLATINUM — predict an assist provider for a match (wins if the player assists). */
export interface MatchAssisterPayload {
  matchId: string;
  playerId: string;
}

/** FREE — pair of finalists, order-independent. */
export interface FinalMatchupPayload {
  teamAId: string;
  teamBId: string;
}

/** FREE — team of the eventual Pichichi. */
export interface TopScorerTeamPayload {
  teamId: string;
}

/** PRO/PLATINUM — four semi-finalists, order-independent. */
export interface SemifinalistsPayload {
  teamIds: string[];
}

/** PLATINUM — predict 3rd place team. */
export interface ThirdPlacePayload {
  teamId: string;
}

/** PLATINUM — predict 2nd best player (Balón de Plata). */
export interface SilverBallPayload {
  playerId: string;
}

/** PLATINUM — predict card range for a match: "low" (<3), "medium" (3-5), "high" (>5). */
export type MatchCardsRange = 'low' | 'medium' | 'high';
export interface MatchCardsPayload {
  matchId: string;
  range: MatchCardsRange;
}

/** PLATINUM-only — exact final score, order matches actual final's home/away. */
export interface FinalScorePayload {
  homeGoals: number;
  awayGoals: number;
}

/**
 * Club competition single final-table position — shared by `league_winner`
 * (FREE), `league_runner_up` (PRO) and `league_third` (PRO). Same `{ teamId }`
 * shape as {@link TournamentWinnerPayload}.
 */
export interface LeagueWinnerPayload {
  teamId: string;
}

/**
 * Club competition order-independent team set — `league_europa` (up to 2),
 * `league_conference` (1) and `league_relegation` (3). Same shape as
 * {@link SemifinalistsPayload}.
 */
export interface LeagueTeamSetPayload {
  teamIds: string[];
}

/** Club competition PLATINUM — full ordered final standings (1st → last). */
export interface LeagueTablePayload {
  teamIds: string[];
}

/** Club competition PRO — first coach to be sacked. Keyed by team. */
export interface CoachSackedPayload {
  teamId: string;
}

/**
 * Club competition PRO — player of the month. One prediction per month; the
 * month key ("YYYY-MM") lives in the prediction's `targetId`, not the payload.
 */
export interface MonthMvpPayload {
  playerId: string;
}

/** PRO+ — knockout-only: which team wins in extra time. Offered only when the
 *  predicted 90' score is a draw. */
export interface MatchExtraTimeWinnerPayload {
  matchId: string;
  teamId: string;
}

/** PLATINUM-only — knockout-only: which team wins the penalty shootout. Offered
 *  only when the predicted 90' score is a draw and the user picks "penaltis". */
export interface MatchPenaltyWinnerPayload {
  matchId: string;
  teamId: string;
}

/** Union of all concrete payload shapes (one per type). */
export type PredictionPayload =
  | MatchExactPayload
  | GroupWinnerPayload
  | GroupThirdPayload
  | TournamentWinnerPayload
  | TopScorerPayload
  | MvpPayload
  | GoldenGlovePayload
  | BestYoungPlayerPayload
  | TopAssisterPayload
  | MatchCardsPayload
  | MatchMvpPayload
  | MatchScorerPayload
  | MatchAssisterPayload
  | FinalMatchupPayload
  | TopScorerTeamPayload
  | SemifinalistsPayload
  | ThirdPlacePayload
  | SilverBallPayload
  | FinalScorePayload
  | LeagueWinnerPayload
  | LeagueTeamSetPayload
  | LeagueTablePayload
  | CoachSackedPayload
  | MonthMvpPayload
  | MatchExtraTimeWinnerPayload
  | MatchPenaltyWinnerPayload;

// --- Aggregate --------------------------------------------------------------

/**
 * A single prediction made by a user for a specific league.
 *
 * `payloadJson` is the wire format (string). Use `parsePayload(p)` /
 * `serializePayload(payload, type)` to convert to/from the typed payloads.
 */
export interface Prediction {
  id: string;
  userId: string;
  leagueId: string;
  type: PredictionType;
  targetId?: string;
  payloadJson: string;
  placedAt: string;
  updatedAt: string;
  lockedAt?: string;
  pointsAwarded: number;
  scoredAt?: string;
  isJoker: boolean;
}

export function emptyPrediction(): Prediction {
  return {
    id: uuid(),
    userId: '',
    leagueId: '',
    type: 'match_exact',
    payloadJson: '',
    placedAt: '',
    updatedAt: '',
    pointsAwarded: 0,
    isJoker: false,
  };
}

export function isLocked(p: Prediction): boolean {
  return !!p.lockedAt;
}

export function isScored(p: Prediction): boolean {
  return !!p.scoredAt;
}

// --- Payload (de)serialization ---------------------------------------------

/**
 * Parses the wire `payloadJson` into a typed payload. Returns `null` if the
 * JSON is empty or malformed — callers should treat that as "no payload yet".
 */
export function parsePayload(p: Prediction): PredictionPayload | null {
  if (!p.payloadJson) return null;
  try {
    return JSON.parse(p.payloadJson) as PredictionPayload;
  } catch {
    return null;
  }
}

/**
 * Serializes a typed payload into the wire string used by the backend.
 *
 * The `type` parameter is currently informational — payload shape is
 * implicit in the union — but kept on the signature so consumers can be
 * type-safe at the call site.
 */
export function serializePayload<P extends PredictionPayload>(
  payload: P,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _type: PredictionType,
): string {
  return JSON.stringify(payload);
}

/** Convenience: build a payload-only `match_exact` typed object. */
export function buildMatchExactPayload(matchId: string, homeGoals: number, awayGoals: number): MatchExactPayload {
  return { matchId, homeGoals, awayGoals };
}

/** Convenience: build a payload-only `group_winner` typed object. */
export function buildGroupWinnerPayload(groupKey: string, firstTeamId: string, secondTeamId: string): GroupWinnerPayload {
  return { groupKey, firstTeamId, secondTeamId };
}

/** Convenience: build a payload-only `group_third` typed object. */
export function buildGroupThirdPayload(groupKey: string, teamId: string): GroupThirdPayload {
  return { groupKey, teamId };
}

// --- League-scoped match pick projection (used by match detail page) -------

/**
 * Read-model returned by `GET /user/predictions/league/{leagueId}/match/{matchId}`.
 * Before kickoff the array only contains the caller's own pick (if any);
 * after kickoff it contains every league member's pick. `pointsAwarded`
 * is non-zero only after the match has been scored.
 */
export interface MatchPredictionPick {
  predictionId: string;
  userId: string;
  displayName: string;
  /**
   * True once this member has placed a pick for the match. In a coins-enabled
   * league the pre-match roster lists every predictor by name with `predicted`
   * true but `homeGoals`/`awayGoals` null until the match reveals.
   */
  predicted?: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  pointsAwarded: number | null;
  isLocked: boolean;
  isJoker: boolean;
  /** Power-up reveal: actor display name if this pick was sabotaged ("Cambiado por X"). */
  sabotagedByDisplayName?: string;
  /** Power-up reveal: true if this pick is protected by a shield. */
  shielded?: boolean;
  /** True if the CURRENT user already sabotaged this pick (only the actor sees this). */
  sabotagedByMe?: boolean;
  /**
   * Power-up reveal: true when the CURRENT user paid an espía to see this
   * rival's pick before the kickoff reveal. When true, `homeGoals`/`awayGoals`
   * carry the revealed score even though `isLocked`/reveal is still false.
   */
  spiedByMe?: boolean;
  /** Knockout tie-break add-on (only when the 90' pick is a draw). */
  tieKind?: 'extra_time' | 'penalty' | null;
  /** Team backed to win in extra time / on penalties. */
  tieWinnerTeamId?: string | null;
}

/**
 * One league member's pick for a tournament-wide / per-group prediction,
 * returned by `GET /user/predictions/league/{leagueId}/tournament/{type}`.
 * The raw `payloadJson` is decoded client-side (with the teams/players maps)
 * so the reveal screen renders each pick the same way the owner sees it.
 */
export interface TournamentPredictionPick {
  userId: string;
  displayName: string;
  payloadJson: string;
  isJoker: boolean;
  pointsAwarded: number;
  /** ISO timestamp set once the slot has been resolved/scored; absent if pending. */
  scoredAt?: string;
}

/** Wire response for the tournament-wide reveal endpoint. */
export interface TournamentPredictionsInLeague {
  locked: boolean;
  predictions: TournamentPredictionPick[];
}

/**
 * One league member's `month_mvp` pick for a single month, returned by
 * `GET /user/predictions/league/{leagueId}/season/month_mvp/{monthKey}`.
 * `payloadJson` decodes to `{ playerId }` client-side, like the other reveals.
 */
export interface MonthMvpPick {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  payloadJson: string;
  isJoker: boolean;
  pointsAwarded: number;
}

/**
 * Wire response for the per-month `month_mvp` reveal. `locked === revealed`:
 * both flip at the kickoff of that month's first match in the competition.
 */
export interface MonthMvpPredictionsInLeague {
  locked: boolean;
  revealed: boolean;
  predictions: MonthMvpPick[];
}

/**
 * One league member's PLATINUM per-match pick (cards / MVP / goalscorer),
 * returned by `GET /user/predictions/league/{leagueId}/match/{matchId}/platinum`.
 * The flat list carries `type` so the client can split it back into the three
 * per-match sections; `payloadJson` is decoded client-side like the score reveal.
 */
export interface MatchPlatinumPredictionPick {
  predictionId?: string;
  userId: string;
  displayName: string;
  type: PredictionType;
  payloadJson: string;
  isJoker: boolean;
  pointsAwarded: number;
  /** Power-up reveal: actor display name if this pick was sabotaged. */
  sabotagedByDisplayName?: string;
  /** Power-up reveal: true if this pick is protected by a shield. */
  shielded?: boolean;
  /** True if the CURRENT user already sabotaged this pick (only the actor sees this). */
  sabotagedByMe?: boolean;
  /**
   * Power-up reveal: true when the CURRENT user paid an espía to see this
   * rival's pick before the kickoff reveal. When true, `payloadJson` carries
   * the revealed pick even though the reveal is otherwise still locked.
   */
  spiedByMe?: boolean;
}

/** Wire response for the PLATINUM per-match reveal endpoint. */
/** One of the caller's own APPLIED power-ups on their pick for this match. */
export interface OwnPowerUp {
  predictionId: string;
  /** Frontend PowerUpType string, e.g. 'double_or_nothing' | 'shield'. */
  type: string;
}

export interface MatchPlatinumPredictionsInLeague {
  locked: boolean;
  predictions: MatchPlatinumPredictionPick[];
  /** The caller's own active power-ups on their picks (server-authoritative). */
  ownPowerUps?: OwnPowerUp[];
}
