package app.sabios.core.prediction.domain.payload;

/**
 * Predicted card range for a match: "low" (&lt;3), "medium" (3-5), "high" (&gt;5).
 *
 * <p>PLATINUM-only prediction. Scored when admin resolves the match with totalCards.
 */
public record MatchCardsPayload(String matchId, String range) implements PredictionPayload {
}
