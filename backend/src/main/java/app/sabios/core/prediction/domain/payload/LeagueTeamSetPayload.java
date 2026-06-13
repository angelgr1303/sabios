package app.sabios.core.prediction.domain.payload;

import java.util.List;

/**
 * Predicted set of teams for the order-independent club competition globals:
 * {@code league_europa} (up to 2), {@code league_conference} (1) and
 * {@code league_relegation} (3). Mirrors {@link SemifinalistsPayload}: scoring
 * intersects the predicted set with the actual qualifiers and awards points per
 * correct team.
 */
public record LeagueTeamSetPayload(List<String> teamIds) implements PredictionPayload {
}
