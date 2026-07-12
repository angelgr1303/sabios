package app.sabios.core.prediction.domain.payload;

/**
 * Predict which team wins a knockout match IF it is decided on penalties.
 *
 * <p>PLATINUM-only, knockout matches only. Scored correct when the match went to
 * a penalty shootout and {@code teamId} is the winner. Auto-resolved from
 * football-data's {@code score.duration} + winner.
 */
public record MatchPenaltyWinnerPayload(String matchId, String teamId) implements PredictionPayload {
}
