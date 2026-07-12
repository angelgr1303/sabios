package app.sabios.core.prediction.application.query;

/**
 * Read projection of one user's {@code match_exact} prediction for a match
 * inside a specific league. Enriched with the predictor's displayName so the
 * frontend "Quién acertó" list can render avatars + names.
 *
 * <p>For knockout fixtures the projection also carries the user's tie-break
 * add-on pick when their 90' prediction is a draw: {@code tieKind} is
 * {@code "extra_time"} or {@code "penalty"} (null otherwise) and
 * {@code tieWinnerTeamId} the team they backed to win that way.</p>
 */
public record MatchPredictionView(
    String predictionId,
    String userId,
    String displayName,
    Integer homeGoals,
    Integer awayGoals,
    Integer pointsAwarded,
    Boolean isLocked,
    Boolean isJoker,
    String tieKind,
    String tieWinnerTeamId
) {}
