package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Locks the tournament-wide predictions ({@code group_winner},
 * {@code tournament_winner}, {@code top_scorer}) for all users. Idempotent.
 *
 * <p>Triggered when the first match of the tournament kicks off (or, for
 * group winners, when matchday 1 of that group begins — that variant is
 * handled per-match by {@link LockPredictionsForMatch}, this command is the
 * global sweep used at tournament start).
 */
public record LockTournamentPredictions() implements Command {
}
