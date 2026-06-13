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
    String tier,
    /** {@code tier} (league upgrade) or {@code coinpack} (SabiCoins pack). Defaults to {@code tier}. */
    String product,
    /** {@code small} | {@code medium} | {@code large} when product is {@code coinpack}; null otherwise. */
    String coinPack
) implements Command {

    /**
     * Back-compat ctor for tier upgrades. Existing callers (and tests) that pass
     * only {@code (id, leagueId, userId, tier)} keep compiling unchanged and
     * default to the {@code tier} product with no coin pack.
     */
    public CreateCheckoutSession(String id, String leagueId, String userId, String tier) {
        this(id, leagueId, userId, tier, "tier", null);
    }

    public String safeTier() {
        if (tier == null || tier.isBlank()) return "pro";
        String t = tier.toLowerCase();
        return "platinum".equals(t) ? "platinum" : "pro";
    }

    public String safeProduct() {
        return "coinpack".equalsIgnoreCase(product) ? "coinpack" : "tier";
    }

    public boolean isCoinPack() {
        return "coinpack".equalsIgnoreCase(product);
    }
}
