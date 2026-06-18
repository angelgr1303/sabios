package app.sabios.core.powerup.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Buy & apply a {@code spy} power-up: reveal a rival's pick before the match
 * kicks off. The reveal is per-actor: only the buyer sees the spied pick early;
 * the rest of the league still waits for the normal reveal.
 *
 * <ul>
 *   <li>{@code id} — the new {@code PowerUpUsage} aggregate id.</li>
 *   <li>{@code actorUserId} — the buyer (resolved from the session).</li>
 *   <li>{@code victimUserId} — owner of the targeted prediction.</li>
 *   <li>{@code targetPredictionId} — the prediction to reveal.</li>
 * </ul>
 */
public record RevealRivalPick(
    String id,
    String actorUserId,
    String leagueId,
    String victimUserId,
    String targetPredictionId
) implements Command {
}
