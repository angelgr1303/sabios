package app.sabios.core.entitlement.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to flip a league's entitlement from {@code free} to a paid tier
 * after a successful Stripe checkout.
 *
 * <p>{@code id} is the {@code leagueId} so the existing entitlement can be
 * located via {@code EntitlementRepository.findByLeagueId} — entitlements
 * are uniquely keyed by league, not by their own surrogate id, from a
 * domain perspective.</p>
 *
 * <p>{@code tier} is the purchased tier ({@code pro} | {@code platinum}); the
 * aggregate resolves it via {@code LeagueTier.paidOrPro} (defaults to PRO).</p>
 */
public record MarkEntitlementPro(
    String id,
    String stripeCheckoutSessionId,
    String purchasedByUserId,
    String tier
) implements Command {

    public String leagueId() {
        return id;
    }
}
