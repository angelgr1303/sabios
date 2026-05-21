package app.sabios.payment.infrastructure;

import app.sabios.payment.domain.StripeNotConfiguredException;
import com.stripe.Stripe;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Event;
import com.stripe.model.checkout.Session;
import com.stripe.net.Webhook;
import com.stripe.param.checkout.SessionCreateParams;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Thin wrapper around the Stripe Java SDK.
 *
 * <p>Knows about two distinct one-time prices ({@code price-id-pro} 10€ and
 * {@code price-id-platinum} 15€) and picks the right one based on the
 * requested tier when creating a Checkout session.
 */
@Component
public class StripeClient {

    private static final Logger log = LoggerFactory.getLogger(StripeClient.class);

    private final String apiKey;
    private final String priceIdPro;
    private final String priceIdPlatinum;
    private final String successUrl;
    private final String cancelUrl;
    private final String webhookSecret;

    public StripeClient(
        @Value("${app.stripe.api-key}") String apiKey,
        @Value("${app.stripe.price-id-pro}") String priceIdPro,
        @Value("${app.stripe.price-id-platinum:}") String priceIdPlatinum,
        @Value("${app.stripe.success-url}") String successUrl,
        @Value("${app.stripe.cancel-url}") String cancelUrl,
        @Value("${app.stripe.webhook-secret}") String webhookSecret
    ) {
        this.apiKey = apiKey;
        this.priceIdPro = priceIdPro;
        this.priceIdPlatinum = priceIdPlatinum;
        this.successUrl = successUrl;
        this.cancelUrl = cancelUrl;
        this.webhookSecret = webhookSecret;
    }

    @PostConstruct
    void init() {
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("Stripe API key is not configured (app.stripe.api-key). Checkout calls will throw StripeNotConfiguredException.");
            return;
        }
        Stripe.apiKey = apiKey;
    }

    public StripeSessionResponse createCheckoutSession(String leagueId, String userId) {
        return createCheckoutSession(leagueId, userId, "pro");
    }

    public StripeSessionResponse createCheckoutSession(String leagueId, String userId, String tier) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new StripeNotConfiguredException();
        }

        String priceId = priceFor(tier);

        SessionCreateParams params = SessionCreateParams.builder()
            .setMode(SessionCreateParams.Mode.PAYMENT)
            .addLineItem(
                SessionCreateParams.LineItem.builder()
                    .setPrice(priceId)
                    .setQuantity(1L)
                    .build()
            )
            // {CHECKOUT_SESSION_ID} is substituted by Stripe at redirect time so
            // the frontend success page can confirm + complete the upgrade
            // when webhooks aren't reachable (e.g. local dev).
            .setSuccessUrl(successUrl + "?leagueId=" + leagueId + "&tier=" + tier
                + "&session_id={CHECKOUT_SESSION_ID}")
            .setCancelUrl(cancelUrl + "?leagueId=" + leagueId)
            .setClientReferenceId(leagueId)
            .putMetadata("leagueId", leagueId)
            .putMetadata("userId", userId)
            .putMetadata("tier", tier)
            .build();

        try {
            Session session = Session.create(params);
            return new StripeSessionResponse(session.getId(), session.getUrl());
        } catch (StripeException e) {
            throw new IllegalStateException("Stripe checkout session creation failed: " + e.getMessage(), e);
        }
    }

    private String priceFor(String tier) {
        if ("platinum".equalsIgnoreCase(tier)) {
            if (priceIdPlatinum == null || priceIdPlatinum.isBlank()) {
                throw new IllegalStateException("Stripe price for PLATINUM is not configured (app.stripe.price-id-platinum).");
            }
            return priceIdPlatinum;
        }
        return priceIdPro;
    }

    public Event verifyWebhook(String payload, String signature) throws SignatureVerificationException {
        return Webhook.constructEvent(payload, signature, webhookSecret);
    }

    /** Fetch a Checkout Session by id. Used by the client-driven complete flow
     *  to verify {@code payment_status} without relying on webhook delivery. */
    public Session fetchSession(String stripeSessionId) throws StripeException {
        if (apiKey == null || apiKey.isBlank()) {
            throw new StripeNotConfiguredException();
        }
        return Session.retrieve(stripeSessionId);
    }
}
