package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Record a native IAP league-tier purchase (RevenueCat) and — when the target
 * league can still be upgraded — apply it through the same entitlement chain
 * the Stripe webhook uses.
 *
 * <p>Dispatched from the AFTER_COMMIT listener on {@code IapTierPurchased}.
 * Idempotent by {@code transactionId} (unique on {@code iap_tier_purchase}).</p>
 */
public record RecordIapTierPurchase(
    String id,
    String transactionId,
    String userId,
    String leagueId,
    String tier,
    String productId,
    String environment
) implements Command {
}
