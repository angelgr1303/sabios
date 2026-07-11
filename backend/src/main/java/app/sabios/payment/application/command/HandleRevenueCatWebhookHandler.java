package app.sabios.payment.application.command;

import app.sabios.payment.domain.InvalidRevenueCatSecretException;
import app.sabios.payment.domain.command.HandleRevenueCatWebhook;
import app.sabios.payment.domain.event.IapCoinsPurchased;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainEventPublisher;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;

/**
 * Handler for {@link HandleRevenueCatWebhook} — the crediting bridge for
 * native SabiCoins purchases (StoreKit / Play Billing via RevenueCat).
 *
 * <p>Pipeline:</p>
 * <ol>
 *   <li>Verify the shared-secret {@code Authorization} header (constant-time;
 *       fail closed when unconfigured).</li>
 *   <li>Parse the event JSON. Only purchase events for coin products are
 *       relevant ({@code NON_RENEWING_PURCHASE} — consumables — plus
 *       {@code INITIAL_PURCHASE} for safety); everything else is logged and
 *       ignored with a 200 so RevenueCat stops retrying.</li>
 *   <li>Map {@code product_id} ({@code app.sabios.coins.<pack>}) → pack id and
 *       {@code app_user_id} → our user id (the app configures the RevenueCat
 *       SDK with the Sabios user id — anonymous ids cannot be credited).</li>
 *   <li>Publish {@link IapCoinsPurchased}; the AFTER_COMMIT listener resolves
 *       the amount server-side and dispatches {@code CreditCoins}, idempotent
 *       by (user, refType=revenuecat, refId=transactionId).</li>
 * </ol>
 *
 * <p>Sandbox events also credit: App Review and TestFlight purchases run in
 * the sandbox environment and reviewers must see the coins arrive.</p>
 */
@Component
public class HandleRevenueCatWebhookHandler implements CommandHandler<HandleRevenueCatWebhook> {

    private static final Logger log = LoggerFactory.getLogger(HandleRevenueCatWebhookHandler.class);

    /** Coin packs are consumables → NON_RENEWING_PURCHASE; INITIAL_PURCHASE kept for safety. */
    private static final Set<String> CREDITING_EVENT_TYPES = Set.of("NON_RENEWING_PURCHASE", "INITIAL_PURCHASE");

    private static final String PRODUCT_PREFIX = "app.sabios.coins.";
    private static final String ANONYMOUS_PREFIX = "$RCAnonymousID:";

    private final ObjectMapper objectMapper;
    private final String webhookSecret;

    public HandleRevenueCatWebhookHandler(
        ObjectMapper objectMapper,
        @Value("${app.revenuecat.webhook-secret:}") String webhookSecret
    ) {
        this.objectMapper = objectMapper;
        this.webhookSecret = webhookSecret;
    }

    @Override
    public Object handle(HandleRevenueCatWebhook command) {
        verifySecret(command.authorizationHeader());

        JsonNode event;
        try {
            JsonNode root = objectMapper.readTree(command.rawPayload() == null ? "" : command.rawPayload());
            event = root.path("event");
        } catch (Exception e) {
            log.warn("[revenuecat] unparseable webhook payload — ignoring ({})", e.getMessage());
            return null;
        }

        String type = event.path("type").asText("");
        if (!CREDITING_EVENT_TYPES.contains(type)) {
            log.info("[revenuecat] ignoring event type: {}", type.isEmpty() ? "<none>" : type);
            return null;
        }

        String productId = event.path("product_id").asText("");
        if (!productId.startsWith(PRODUCT_PREFIX)) {
            log.info("[revenuecat] ignoring non-coin product: {}", productId);
            return null;
        }
        String coinPack = productId.substring(PRODUCT_PREFIX.length());

        String appUserId = event.path("app_user_id").asText("");
        if (appUserId.isEmpty() || appUserId.startsWith(ANONYMOUS_PREFIX)) {
            // The app always configures the SDK with the Sabios user id; an
            // anonymous purchase cannot be attributed. Log loudly (it is money
            // already collected) but return 200 — retrying will never fix it.
            log.error("[revenuecat] purchase with unattributable app_user_id='{}' product={} tx={} — NOT credited",
                appUserId, productId, event.path("transaction_id").asText(""));
            return null;
        }

        String transactionId = event.path("transaction_id").asText("");
        if (transactionId.isEmpty()) transactionId = event.path("id").asText("");
        if (transactionId.isEmpty()) {
            log.warn("[revenuecat] event without transaction_id/id — ignoring (cannot be idempotent)");
            return null;
        }

        String environment = event.path("environment").asText("");
        DomainEventPublisher.publish(new IapCoinsPurchased(transactionId, appUserId, coinPack, environment));
        log.info("[revenuecat] purchase accepted -- userId={}, pack={}, tx={}, env={}",
            appUserId, coinPack, transactionId, environment);
        return null;
    }

    private void verifySecret(String received) {
        if (webhookSecret == null || webhookSecret.isBlank()) {
            // Fail closed: without a configured secret NOTHING is credited.
            throw new InvalidRevenueCatSecretException("webhook secret not configured");
        }
        byte[] expected = webhookSecret.getBytes(StandardCharsets.UTF_8);
        byte[] actual = (received == null ? "" : received).getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expected, actual)) {
            throw new InvalidRevenueCatSecretException("authorization header mismatch");
        }
    }
}
