package app.sabios.core.prediction.domain.payload;

/**
 * Predicted exact score for one match.
 */
public record MatchExactPayload(String matchId, int homeGoals, int awayGoals) implements PredictionPayload {
}
