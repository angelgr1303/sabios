package app.sabios.core.powerup.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Buy & apply a {@code repick} power-up: change your own MVP/scorer pick after
 * the jornada has started (bypasses the normal lock via the paid path).
 */
public record RepickAfterLock(
    String id,
    String userId,
    String leagueId,
    String targetPredictionId,
    String newPayloadJson
) implements Command {
}
