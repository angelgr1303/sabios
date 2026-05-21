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
 * <p>Wraps the two SDK calls we depend on:
 * <ul>
 *   <li>{@link #createCheckoutSession(String, String)} — creates a one-time
 *       Checkout session for the Liga PRO price.</li>
 *   <li>{@link #verifyWebhook(String, String)} — verifies + parses a Stripe
 *       webhook event using the configured signing secret.</li>
 * </ul>
 *
 * <p>Designed to be subclassed in unit tests so handlers can be exercised
 * without hitting Stripe. See {@code CreateCheckoutSessionHandlerTest}.
 */
@Component
public class StripeClient {

    private static final Logger log = LoggerFactory.getLogger(StripeClient.class);

    private final String apiKey;
    private final String priceIdPro;
    private final String successUrl;
    private final String cancelUrl;
    private final String webhookSecret;

    public StripeClient(
        @Value("${app.stripe.api-key}") String apiKey,
        @Value("${app.stripe.price-id-pro}") String priceIdPro,
        @Value("${app.stripe.success-url}") String successUrl,
        @Value("${app.stripe.cancel-url}") String cancelUrl,
        @Value("${app.stripe.webhook-secret}") String webhookSecret
    ) {
        this.apiKey = apiKey;
        this.priceIdPro = priceIdPro;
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

    /**
     * Create a one-time Checkout session for the Liga PRO upgrade for the given league.
     *
     * @return a {@link StripeSessionResponse} carrying the Stripe session id + hosted URL
     * @throws StripeNotConfiguredException if {@code app.stripe.api-key} is blank
     */
    public StripeSessionResponse createCheckoutSession(String leagueId, String userId) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new StripeNotConfiguredException();
        }

        SessionCreateParams params = SessionCreateParams.builder()
            .setMode(SessionCreateParams.Mode.PAYMENT)
            .addLineItem(
                SessionCreateParams.LineItem.builder()
                    .setPrice(priceIdPro)
                    .setQuantity(1L)
                    .build()
            )
            .setSuccessUrl(successUrl + "?leagueId=" + leagueId)
            .setCancelUrl(cancelUrl + "?leagueId=" + leagueId)
            .setClientReferenceId(leagueId)
            .putMetadata("leagueId", leagueId)
            .putMetadata("userId", userId)
            .build();

        try {
            Session session = Session.create(params);
            return new StripeSessionResponse(session.getId(), session.getUrl());
        } catch (StripeException e) {
            // Surface as runtime — the global exception handler will translate it.
            throw new IllegalStateException("Stripe checkout session creation failed: " + e.getMessage(), e);
        }
    }

    /**
     * Verify a Stripe webhook signature and return the parsed {@link Event}.
     *
     * @throws SignatureVerificationException if the signature does not match
     */
    public Event verifyWebhook(String payload, String signature) throws SignatureVerificationException {
        return Webhook.constructEvent(payload, signature, webhookSecret);
    }
}
