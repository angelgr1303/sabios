package app.sabios.core.prediction.domain.payload;

/**
 * Predicted 1st and 2nd team for a group (A–H).
 */
public record GroupWinnerPayload(String groupKey, String firstTeamId, String secondTeamId) implements PredictionPayload {
}
