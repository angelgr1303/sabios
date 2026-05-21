package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to flip a league from FREE to PRO tier.
 *
 * <p>Fired by the entitlement context after a successful Stripe checkout
 * webhook completes ({@code OnEntitlementUpgradedSpringListener}). Never
 * triggered directly from a user-facing controller.</p>
 */
public record UpgradeLeagueToPro(String id) implements Command {

    public String leagueId() {
        return id;
    }
}
