package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin operation: set or correct the final score of an already-finished match.
 *
 * <p>Built for matches that finished with a missing or wrong score (upstream
 * reported FINISHED before populating the goals). Re-runs the finish pipeline so
 * predictions are re-scored and the leaderboard re-snapshotted.
 *
 * <p>{@code winnerTeamId} is only consulted for knockout matches tied on the
 * 90-minute score; otherwise it is derived from the goals (knockout) or stays
 * null (group stage). {@code duration} says how a knockout tie was settled —
 * {@code extra_time} or {@code penalty_shootout} — and backs the prórroga /
 * penaltis predictions; it is ignored when the 90-minute score already has a
 * winner (regular time) or for group games.
 */
public record CorrectMatchScore(
    String matchId,
    Integer homeGoals,
    Integer awayGoals,
    String winnerTeamId,
    String duration
) implements Command {}
