package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Lock every {@code match_exact} (and {@code match_mvp} for knockouts)
 * prediction tied to the given matchId. Idempotent.
 */
public record LockPredictionsForMatch(String matchId) implements Command {
}
