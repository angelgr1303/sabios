package app.sabios.payment.domain;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when the {@code Stripe-Signature} header on a webhook request fails
 * verification against {@code app.stripe.webhook-secret}.
 *
 * <p>The {@code GlobalExceptionHandler} maps this to HTTP 409 by default; an
 * explicit 400 handler may be added per-route. Stripe treats anything in the
 * 4xx range as "do not retry", which matches our intent.
 */
public class InvalidStripeSignatureException extends DomainException {

    public InvalidStripeSignatureException(String reason) {
        super("INVALID_STRIPE_SIGNATURE", "Stripe webhook signature verification failed: " + reason);
    }
}
