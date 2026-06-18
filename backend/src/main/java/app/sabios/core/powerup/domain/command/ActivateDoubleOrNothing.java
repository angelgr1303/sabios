package app.sabios.core.powerup.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Buy & apply a {@code double_or_nothing} power-up: double the stake on your own
 * match prop pick ({@code match_mvp} / {@code match_cards} / {@code match_scorer}).
 *
 * <p>The coin cost is the stake; on a hit the scoring engine doubles the points
 * (via the {@code PredictionStakeMultiplierPort}). A miss simply burns the coins
 * already debited at activation — no extra penalty.</p>
 *
 * <ul>
 *   <li>{@code id} — the new {@code PowerUpUsage} aggregate id.</li>
 *   <li>{@code userId} — the buyer (resolved from the session).</li>
 *   <li>{@code targetPredictionId} — the actor's own match prop prediction.</li>
 * </ul>
 */
public record ActivateDoubleOrNothing(
    String id,
    String userId,
    String leagueId,
    String targetPredictionId
) implements Command {
}
