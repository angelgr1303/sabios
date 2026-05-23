package app.sabios.core.prediction.domain.command;

import app.sabios.core.prediction.domain.payload.GroupStandingPayload;
import app.sabios.shared.ddd.Command;

import java.util.Map;

/**
 * Score every tournament-wide prediction after the tournament finishes:
 * {@code tournament_winner}, {@code top_scorer}, {@code group_winner},
 * {@code third_place}, {@code silver_ball}, and {@code best_young_player}.
 *
 * @param tournamentWinnerTeamId   actual winner team id
 * @param topScorerPlayerId        actual top scorer player id
 * @param groupStandings           groupKey → {@link GroupStandingPayload}
 * @param thirdPlaceTeamId         actual 3rd place (bronze medal) team id — nullable
 * @param silverBallPlayerId       actual Balon de Plata player id — nullable
 * @param bestYoungPlayerId        actual FIFA Young Player Award player id — nullable
 */
public record ScoreTournamentPredictions(
    String tournamentWinnerTeamId,
    String topScorerPlayerId,
    Map<String, GroupStandingPayload> groupStandings,
    String thirdPlaceTeamId,
    String silverBallPlayerId,
    String bestYoungPlayerId
) implements Command {
}
