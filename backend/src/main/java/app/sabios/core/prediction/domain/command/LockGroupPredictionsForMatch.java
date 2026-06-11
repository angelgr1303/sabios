package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Lock the per-group bets ({@code group_winner} + {@code group_third}) for the
 * group the given match belongs to. Fired when a group-stage match kicks off,
 * so each group's 1º/2º/3º predictions close with that group's first fixture
 * (knockout matches are ignored). Idempotent.
 */
public record LockGroupPredictionsForMatch(String matchId) implements Command {
}
