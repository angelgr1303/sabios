package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Process an incoming RevenueCat webhook (native IAP for SabiCoins).
 *
 * <p>{@code authorizationHeader} is the literal {@code Authorization} header
 * RevenueCat was configured to send; it is verified against
 * {@code app.revenuecat.webhook-secret} inside the handler (same layering as
 * the Stripe signature check).</p>
 */
public record HandleRevenueCatWebhook(
    String rawPayload,
    String authorizationHeader
) implements Command {
}
