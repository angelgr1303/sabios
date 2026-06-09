package app.sabios.core.prediction.domain.payload;

/**
 * Predicted goalscorer for a specific match: if the chosen player scores at
 * least one goal in the match, the prediction wins.
 *
 * <p>PLATINUM-only prediction. Scored when the admin resolves the match with
 * the list of goalscorers (the football-data free tier does not expose
 * per-match scorers, so they are entered manually — same flow as MOTM).
 */
public record MatchScorerPayload(String matchId, String playerId) implements PredictionPayload {
}
