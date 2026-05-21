package app.sabios.core.prediction.domain.payload;

/**
 * Predicted pair of finalists for the World Cup final.
 *
 * <p>FREE-tier prediction. Order is irrelevant for scoring — the
 * {@code ScoringService} treats the two team IDs as a set.
 */
public record FinalMatchupPayload(String teamAId, String teamBId) implements PredictionPayload {
}
