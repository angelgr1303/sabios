package app.sabios.core.prediction.domain.payload;

/**
 * Predicted tournament top scorer player.
 */
public record TopScorerPayload(String playerId) implements PredictionPayload {
}
