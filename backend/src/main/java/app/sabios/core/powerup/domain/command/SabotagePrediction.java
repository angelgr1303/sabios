package app.sabios.core.powerup.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Buy & apply a {@code sabotage} power-up: change a league-mate's match
 * prediction. Revealed as "cambiado por X" once the jornada locks.
 *
 * <ul>
 *   <li>{@code id} — the new {@code PowerUpUsage} aggregate id.</li>
 *   <li>{@code actorUserId} — the buyer (resolved from the session).</li>
 *   <li>{@code victimUserId} — owner of the targeted prediction.</li>
 *   <li>{@code targetPredictionId} — the prediction to overwrite.</li>
 *   <li>{@code newPayloadJson} — the replacement payload chosen by the actor.</li>
 * </ul>
 */
public record SabotagePrediction(
    String id,
    String actorUserId,
    String leagueId,
    String victimUserId,
    String targetPredictionId,
    String newPayloadJson
) implements Command {
}
