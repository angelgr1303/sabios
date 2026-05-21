package app.sabios.core.prediction.domain.payload;

/**
 * Predicted THIRD-place team for a group (A–H).
 *
 * <p>PRO/PLATINUM-only prediction type. Smaller bonus than {@code group_winner_2nd_correct}.
 */
public record GroupThirdPayload(String groupKey, String teamId) implements PredictionPayload {
}
