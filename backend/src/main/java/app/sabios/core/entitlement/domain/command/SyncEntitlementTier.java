package app.sabios.core.entitlement.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to align a league's entitlement tier with an admin-driven tier flip
 * on the league aggregate (no payment involved).
 *
 * <p>{@code id} is the {@code leagueId}. Unlike {@link MarkEntitlementPro}, this
 * does not stamp any Stripe purchase metadata — it only mirrors the tier so the
 * entitlement and league contexts never disagree after a manual admin grant.</p>
 */
public record SyncEntitlementTier(
    String id,
    String tier
) implements Command {

    public String leagueId() {
        return id;
    }
}
