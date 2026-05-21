package app.sabios.core.tournament.domain.command.match;

import app.sabios.shared.ddd.Command;

/**
 * Command to update an in-progress match's score and status (e.g. while live).
 *
 * <p>For terminal transitions, prefer {@link FinishMatch} which also captures
 * the winner.
 */
public record UpdateMatchScore(
    String id,
    Integer homeGoals,
    Integer awayGoals,
    String status
) implements Command {
}
