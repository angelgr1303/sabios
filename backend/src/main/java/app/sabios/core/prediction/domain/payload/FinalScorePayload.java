package app.sabios.core.prediction.domain.payload;

/**
 * Predicted exact score of the World Cup final.
 *
 * <p>PLATINUM-only prediction. {@code homeGoals} / {@code awayGoals} are
 * matched against the actual final's home/away assignment (order matters).
 */
public record FinalScorePayload(int homeGoals, int awayGoals) implements PredictionPayload {
}
