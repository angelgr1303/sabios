package app.sabios.core.powerup.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Buy & activate a {@code shield} power-up: protect your own prediction so it
 * can't be sabotaged. The usage row itself IS the protection — no prediction
 * mutation is needed.
 */
public record ActivateShield(
    String id,
    String userId,
    String leagueId,
    String targetPredictionId
) implements Command {
}
