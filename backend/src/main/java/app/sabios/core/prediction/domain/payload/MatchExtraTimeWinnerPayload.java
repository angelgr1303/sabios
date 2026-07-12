package app.sabios.core.prediction.domain.payload;

/**
 * Predict which team wins a knockout match IF it is decided in extra time.
 *
 * <p>PLATINUM-only, knockout matches only. Scored correct when the match was
 * settled in extra time (not penalties) and {@code teamId} is the winner.
 * Auto-resolved from football-data's {@code score.duration} + winner.
 */
public record MatchExtraTimeWinnerPayload(String matchId, String teamId) implements PredictionPayload {
}
