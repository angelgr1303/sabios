package app.sabios.core.prediction.domain.payload;

/**
 * Predicted Balon de Plata (2nd best player of the tournament).
 *
 * <p>PLATINUM-only prediction. Same shape as {@link TopScorerPayload}.
 */
public record SilverBallPayload(String playerId) implements PredictionPayload {
}
