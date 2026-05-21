package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to create a Stripe Checkout session that upgrades a league to a
 * paid tier ({@code pro} or {@code platinum}).
 *
 * <p>{@code id} is the {@code CheckoutSession} aggregate id (UUID v4). The
 * Stripe {@code sessionId} is obtained as a side-effect of calling Stripe
 * and is stored on the aggregate after creation.
 */
public record CreateCheckoutSession(
    String id,
    String leagueId,
    String userId,
    /** {@code pro} or {@code platinum}. Defaults to {@code pro} when blank. */
    String tier
) implements Command {

    public String safeTier() {
        if (tier == null || tier.isBlank()) return "pro";
        String t = tier.toLowerCase();
        return "platinum".equals(t) ? "platinum" : "pro";
    }
}
