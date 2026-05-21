package app.sabios.core.prediction.domain.payload;

/**
 * Predicted team that will produce the tournament top scorer.
 *
 * <p>FREE-tier prediction. Scored if the actual Pichichi belongs to this team.
 */
public record TopScorerTeamPayload(String teamId) implements PredictionPayload {
}
