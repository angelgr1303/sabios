package app.sabios.core.prediction.application.query;

/**
 * Read projection of one user's {@code match_exact} prediction for a match
 * inside a specific league. Enriched with the predictor's displayName so the
 * frontend "Quién acertó" list can render avatars + names.
 */
public record MatchPredictionView(
    String predictionId,
    String userId,
    String displayName,
    Integer homeGoals,
    Integer awayGoals,
    Integer pointsAwarded,
    Boolean isLocked,
    Boolean isJoker
) {}
