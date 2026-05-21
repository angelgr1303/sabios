package app.sabios.core.prediction.domain.command;

import app.sabios.core.prediction.domain.payload.GroupStandingPayload;
import app.sabios.shared.ddd.Command;

import java.util.Map;

/**
 * Score every tournament-wide prediction after the tournament finishes:
 * {@code tournament_winner}, {@code top_scorer}, and {@code group_winner}
 * (one per group key).
 *
 * @param tournamentWinnerTeamId actual winner team id
 * @param topScorerPlayerId      actual top scorer player id
 * @param groupStandings         groupKey → {@link GroupStandingPayload}
 */
public record ScoreTournamentPredictions(
    String tournamentWinnerTeamId,
    String topScorerPlayerId,
    Map<String, GroupStandingPayload> groupStandings
) implements Command {
}
