package app.sabios.core.prediction.domain.payload;

/**
 * Predicted assist provider for a specific match: the chosen player wins points
 * for every assist they provide in the match. Exact sibling of
 * {@link MatchScorerPayload} ({@code { matchId, playerId }}).
 *
 * <p>PLATINUM-only prediction. Scored when the admin resolves the match with
 * the list of assisters (the football-data free tier does not expose per-match
 * assists, so they are entered manually — same flow as the goalscorer).
 */
public record MatchAssisterPayload(String matchId, String playerId) implements PredictionPayload {
}
