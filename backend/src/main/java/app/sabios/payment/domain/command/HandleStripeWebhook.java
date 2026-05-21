package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command carrying a raw Stripe webhook payload + signature header for verification.
 *
 * <p>The handler verifies the signature, deserializes the event, and routes to the
 * appropriate aggregate. No aggregate id is carried — a webhook delivery is not
 * scoped to a single known aggregate at receipt time.
 */
public record HandleStripeWebhook(String rawPayload, String signature) implements Command {
}
