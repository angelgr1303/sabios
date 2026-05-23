package app.sabios.core.prediction.domain.payload;

/**
 * Predicted Man of the Match (MOTM) for a specific match.
 *
 * <p>PLATINUM-only prediction. Scored when admin resolves the match with motmPlayerId.
 */
public record MatchMvpPayload(String matchId, String playerId) implements PredictionPayload {
}
