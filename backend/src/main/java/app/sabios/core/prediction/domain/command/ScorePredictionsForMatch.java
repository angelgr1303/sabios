package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Score every {@code match_exact} prediction targeted at the given matchId.
 *
 * <p>Triggered by {@code MatchFinished}. Idempotent — predictions that were
 * already scored with the same value are left untouched.
 */
public record ScorePredictionsForMatch(String matchId) implements Command {
}
