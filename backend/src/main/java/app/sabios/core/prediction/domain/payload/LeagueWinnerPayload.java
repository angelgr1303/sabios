package app.sabios.core.prediction.domain.payload;

/**
 * Predicted final-table team for a single-position club competition global:
 * {@code league_winner} (champion), {@code league_runner_up} (2nd) and
 * {@code league_third} (3rd) all share this {@code { teamId }} shape — exactly
 * like {@link TournamentWinnerPayload} does for the World Cup champion.
 */
public record LeagueWinnerPayload(String teamId) implements PredictionPayload {
}
