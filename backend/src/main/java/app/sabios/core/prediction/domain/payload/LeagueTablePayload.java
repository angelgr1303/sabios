package app.sabios.core.prediction.domain.payload;

import java.util.List;

/**
 * Predicted full final standings for the PLATINUM {@code league_table} global:
 * an <em>ordered</em> list of team IDs from 1st to last. Scoring awards
 * {@code league_table_per_position} points per team placed in its exact final
 * position. Order is significant (unlike {@link LeagueTeamSetPayload}).
 */
public record LeagueTablePayload(List<String> teamIds) implements PredictionPayload {
}
