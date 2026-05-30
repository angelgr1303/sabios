package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to flip a league from FREE to a paid tier ({@code pro} | {@code platinum}).
 *
 * <p>Fired by the entitlement context after a successful Stripe checkout
 * webhook completes ({@code OnEntitlementUpgradedSpringListener}). Never
 * triggered directly from a user-facing controller.</p>
 *
 * <p>{@code tier} is the purchased tier; the handler/aggregate resolve it via
 * {@code LeagueTier.paidOrPro} (defaults to PRO when null/blank).</p>
 */
public record UpgradeLeagueToPro(String id, String tier) implements Command {

    /** Back-compat constructor for callers that only upgrade to PRO. */
    public UpgradeLeagueToPro(String id) {
        this(id, app.sabios.core.league.domain.model.LeagueTier.PRO);
    }

    public String leagueId() {
        return id;
    }
}
