package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Create a brand-new prediction into a LOCKED jornada via the paid {@code paid_place}
 * power-up (repesca). Bypasses the normal placement lock because the buyer paid
 * coins; the power-up handler already enforced the window (jornada locked, but the
 * target match has not kicked off yet) and the empty-slot invariant.
 *
 * <p>The created prediction is locked immediately on placement (it lands in an
 * already-locked jornada) and otherwise behaves like any normal pick for scoring
 * and reveal.</p>
 *
 * <ul>
 *   <li>{@code id} — the new aggregate id (minted by the power-up handler).</li>
 *   <li>{@code type} — one of the four match-level types.</li>
 *   <li>{@code targetId} — the matchId.</li>
 *   <li>{@code payloadJson} — serialized prediction payload.</li>
 * </ul>
 */
public record PlacePredictionByPowerUp(
    String id,
    String userId,
    String leagueId,
    String type,
    String targetId,
    String payloadJson
) implements Command {
}
