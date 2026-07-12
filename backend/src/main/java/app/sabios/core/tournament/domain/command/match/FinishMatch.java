package app.sabios.core.tournament.domain.command.match;

import app.sabios.shared.ddd.Command;

/**
 * Command to mark a match as finished with the final score.
 *
 * <p>{@code winnerTeamId} is required for knockout matches and ignored for
 * group-stage draws. For knockouts the {@code homeGoals}/{@code awayGoals} are
 * the 90-minute (regular-time) result; {@code duration} records whether the tie
 * was actually settled in regular time, extra time or a penalty shootout (one of
 * {@link app.sabios.core.tournament.domain.model.match.Match#DURATION_REGULAR},
 * {@code DURATION_EXTRA_TIME}, {@code DURATION_PENALTY_SHOOTOUT}, or {@code null}
 * when the provider has not reported it yet).
 */
public record FinishMatch(
    String id,
    Integer homeGoals,
    Integer awayGoals,
    String winnerTeamId,
    String duration
) implements Command {
}
