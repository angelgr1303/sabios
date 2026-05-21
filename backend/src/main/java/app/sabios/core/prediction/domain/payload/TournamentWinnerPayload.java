package app.sabios.core.prediction.domain.payload;

/**
 * Predicted tournament winner team.
 */
public record TournamentWinnerPayload(String teamId) implements PredictionPayload {
}
