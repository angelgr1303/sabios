package app.sabios.core.prediction.domain.payload;

/**
 * Predicted total number of goals scored across the whole tournament.
 *
 * <p>PRO/PLATINUM-only prediction. Tiered scoring: exact, within 5, within 10.
 */
public record TotalTournamentGoalsPayload(int total) implements PredictionPayload {
}
