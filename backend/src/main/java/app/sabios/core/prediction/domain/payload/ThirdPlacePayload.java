package app.sabios.core.prediction.domain.payload;

/**
 * Predicted team that wins the 3rd place match (bronze medal).
 *
 * <p>PLATINUM-only prediction. Same shape as {@link TournamentWinnerPayload}.
 */
public record ThirdPlacePayload(String teamId) implements PredictionPayload {
}
