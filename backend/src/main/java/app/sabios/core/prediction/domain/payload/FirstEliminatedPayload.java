package app.sabios.core.prediction.domain.payload;

/**
 * Predicted team that will be the FIRST one mathematically eliminated from
 * the group stage.
 *
 * <p>PRO/PLATINUM-only prediction.
 */
public record FirstEliminatedPayload(String teamId) implements PredictionPayload {
}
