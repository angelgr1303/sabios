package app.sabios.core.entitlement.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to flip a league's entitlement from {@code free} to {@code pro}.
 *
 * <p>{@code id} is the {@code leagueId} so the existing entitlement can be
 * located via {@code EntitlementRepository.findByLeagueId} — entitlements
 * are uniquely keyed by league, not by their own surrogate id, from a
 * domain perspective.</p>
 */
public record MarkEntitlementPro(
    String id,
    String stripeCheckoutSessionId,
    String purchasedByUserId
) implements Command {

    public String leagueId() {
        return id;
    }
}
