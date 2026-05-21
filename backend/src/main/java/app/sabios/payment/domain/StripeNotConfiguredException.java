package app.sabios.payment.domain;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised in dev/test when {@code app.stripe.api-key} is blank and a checkout
 * is attempted. Lets the app boot without Stripe credentials.
 */
public class StripeNotConfiguredException extends DomainException {

    public StripeNotConfiguredException() {
        super("STRIPE_NOT_CONFIGURED", "Stripe API key is not configured (app.stripe.api-key is blank).");
    }
}
