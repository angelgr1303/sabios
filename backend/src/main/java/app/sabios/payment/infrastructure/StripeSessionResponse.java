package app.sabios.payment.infrastructure;

/**
 * Lightweight DTO returned by {@link StripeClient#createCheckoutSession(String, String)}.
 *
 * <p>The Stripe SDK's {@code com.stripe.model.checkout.Session} class is effectively
 * final for our purposes (its setters are package-private), which makes it awkward
 * to stub in unit tests. We project the only two fields we need — the session id
 * and the hosted checkout URL — into this record so handlers and tests can avoid
 * touching the Stripe SDK directly.
 */
public record StripeSessionResponse(String id, String url) {
}
