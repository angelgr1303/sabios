package app.sabios.core.tournament.domain.command.match;

import app.sabios.shared.ddd.Command;

/**
 * Command to mark a match as finished with the final score.
 *
 * <p>{@code winnerTeamId} is required for knockout matches and ignored for
 * group-stage draws.
 */
public record FinishMatch(
    String id,
    Integer homeGoals,
    Integer awayGoals,
    String winnerTeamId
) implements Command {
}
