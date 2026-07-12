package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Delete the caller's prediction occupying the unique slot
 * {@code (userId, leagueId, type, targetId)}. Idempotent — a no-op if the slot
 * is empty.
 *
 * <p>Used to reconcile the conditional knockout-draw add-ons: when a user's
 * match_exact prediction stops being a draw (or they switch between the
 * extra-time winner and the penalty winner), the stale add-on must be removed
 * so it can never score.
 */
public record DeletePrediction(
    String userId,
    String leagueId,
    String type,
    String targetId
) implements Command {
}
