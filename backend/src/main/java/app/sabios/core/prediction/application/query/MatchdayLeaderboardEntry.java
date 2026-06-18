package app.sabios.core.prediction.application.query;

/**
 * Read model: one row of a per-matchday leaderboard — a user's total points
 * from the predictions tied to that matchday's matches in a single league.
 *
 * <p>Ties share the same {@code position} (standard "1224" ranking). Within a
 * tie the rows are ordered by {@code userId} ascending for a stable, repeatable
 * sequence.
 *
 * @param userId   the predictor
 * @param points   summed points from this matchday's predictions in the league
 * @param position 1-based rank, ties sharing the rank
 */
public record MatchdayLeaderboardEntry(String userId, int points, int position) {
}
