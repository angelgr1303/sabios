package app.sabios.payment.domain;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when a RevenueCat webhook arrives with a missing/incorrect
 * {@code Authorization} header (compared against
 * {@code app.revenuecat.webhook-secret}), or when the secret is not
 * configured at all (fail closed).
 *
 * <p>Mapped to a 4xx by the {@code GlobalExceptionHandler}; RevenueCat stops
 * retrying on 4xx, which matches our intent for unauthenticated calls.</p>
 */
public class InvalidRevenueCatSecretException extends DomainException {

    public InvalidRevenueCatSecretException(String reason) {
        super("INVALID_REVENUECAT_SECRET", "RevenueCat webhook rejected: " + reason);
    }
}
