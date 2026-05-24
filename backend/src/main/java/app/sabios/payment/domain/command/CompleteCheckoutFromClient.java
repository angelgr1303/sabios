package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Client-driven completion of a Stripe Checkout session.
 *
 * <p>Used by the Stripe success-redirect landing page when running locally
 * (where outbound webhooks can't reach our backend without the Stripe CLI).
 * The handler fetches the session from Stripe to verify
 * {@code payment_status === "paid"} before flipping our local
 * {@link app.sabios.payment.domain.model.CheckoutSession} to completed —
 * downstream events (Entitlement upgrade → League upgrade) cascade exactly
 * the same way as the webhook path.
 */
public record CompleteCheckoutFromClient(String stripeSessionId, String userId) implements Command {
}
