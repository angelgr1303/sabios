package app.sabios.payment.application.command;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.payment.domain.InvalidRevenueCatSecretException;
import app.sabios.payment.domain.command.HandleRevenueCatWebhook;
import app.sabios.payment.domain.event.IapCoinsPurchased;
import app.sabios.payment.domain.event.IapTierPurchased;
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
 * Handler for {@link HandleRevenueCatWebhook} — the bridge for native IAP
 * purchases (StoreKit / Play Billing via RevenueCat): SabiCoins packs AND
 * league tier upgrades.
 *
 * <p>Pipeline:</p>
 * <ol>
 *   <li>Verify the shared-secret {@code Authorization} header (constant-time;
 *       fail closed when unconfigured).</li>
 *   <li>Parse the event JSON. Only purchase events for known products are
 *       relevant ({@code NON_RENEWING_PURCHASE} — consumables — plus
 *       {@code INITIAL_PURCHASE} for safety); everything else is logged and
 *       ignored with a 200 so RevenueCat stops retrying.</li>
 *   <li>Map {@code product_id} to what was bought —
 *       {@code app.sabios.coins.<pack>} → coin pack,
 *       {@code app.sabios.tier.<tier>} → league tier — and {@code app_user_id}
 *       → our user id (the app configures the RevenueCat SDK with the Sabios
 *       user id — anonymous ids cannot be attributed). Tier purchases also
 *       need the target league: the app sets the {@code league_id} subscriber
 *       attribute right before purchasing and RevenueCat echoes it back in
 *       {@code subscriber_attributes}.</li>
 *   <li>Publish {@link IapCoinsPurchased} / {@link IapTierPurchased}; the
 *       AFTER_COMMIT listeners resolve the effect server-side, idempotent by
 *       transaction id.</li>
 * </ol>
 *
 * <p>Attribution problems (anonymous user, missing league attribute…) NEVER
 * fail the webhook: the money is already collected and a retry cannot fix
 * them, so they are logged + audited and answered with 200 for manual
 * reconciliation.</p>
 *
 * <p>Sandbox events also apply: App Review and TestFlight purchases run in
 * the sandbox environment and reviewers must see the effect arrive.</p>
 */
@Component
public class HandleRevenueCatWebhookHandler implements CommandHandler<HandleRevenueCatWebhook> {

    private static final Logger log = LoggerFactory.getLogger(HandleRevenueCatWebhookHandler.class);

    /** Coin packs and tier upgrades are consumables/one-shots → NON_RENEWING_PURCHASE; INITIAL_PURCHASE kept for safety. */
    private static final Set<String> CREDITING_EVENT_TYPES = Set.of("NON_RENEWING_PURCHASE", "INITIAL_PURCHASE");

    private static final String PRODUCT_PREFIX = "app.sabios.coins.";
    private static final String TIER_PRODUCT_PREFIX = "app.sabios.tier.";
    private static final String ANONYMOUS_PREFIX = "$RCAnonymousID:";

    /** Subscriber attribute carrying the league a tier purchase upgrades (set by the app pre-purchase). */
    private static final String LEAGUE_ATTRIBUTE = "league_id";

    /** Purchasable tiers — must stay in lockstep with the store products ({@code app.sabios.tier.*}). */
    private static final Set<String> TIER_VALUES = Set.of("pro", "platinum");

    private final ObjectMapper objectMapper;
    private final AuditLog auditLog;
    private final String webhookSecret;

    public HandleRevenueCatWebhookHandler(
        ObjectMapper objectMapper,
        AuditLog auditLog,
        @Value("${app.revenuecat.webhook-secret:}") String webhookSecret
    ) {
        this.objectMapper = objectMapper;
        this.auditLog = auditLog;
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
        if (productId.startsWith(TIER_PRODUCT_PREFIX)) {
            return handleTierPurchase(event, productId);
        }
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

        String transactionId = transactionIdOf(event);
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

    /**
     * League tier purchase ({@code app.sabios.tier.pro|platinum}). The target
     * league arrives as the {@code league_id} subscriber attribute — shape
     * {@code {"league_id": {"value": "...", "updated_at_ms": ...}}} per the
     * RevenueCat webhook event schema. Every unattributable case logs + audits
     * and returns 200 (manual reconciliation — the user already paid).
     */
    private Object handleTierPurchase(JsonNode event, String productId) {
        String transactionId = transactionIdOf(event);
        if (transactionId.isEmpty()) {
            log.warn("[revenuecat] tier event without transaction_id/id — ignoring (cannot be idempotent)");
            return null;
        }

        String tier = productId.substring(TIER_PRODUCT_PREFIX.length());
        if (!TIER_VALUES.contains(tier)) {
            log.error("[revenuecat] tier purchase with unknown product={} tx={} — NOT applied", productId, transactionId);
            auditTierUnattributed(transactionId, "reason=unknown_product product=" + productId);
            return null;
        }

        String appUserId = event.path("app_user_id").asText("");
        if (appUserId.isEmpty() || appUserId.startsWith(ANONYMOUS_PREFIX)) {
            log.error("[revenuecat] tier purchase with unattributable app_user_id='{}' product={} tx={} — NOT applied",
                appUserId, productId, transactionId);
            auditTierUnattributed(transactionId, "reason=anonymous_user product=" + productId);
            return null;
        }

        String leagueId = event.path("subscriber_attributes").path(LEAGUE_ATTRIBUTE).path("value").asText("");
        if (leagueId.isBlank()) {
            // The app sets league_id right before purchasing; without it we
            // cannot know WHICH league to upgrade. Same policy as anonymous
            // coins: log loudly + audit, but 200 — retrying will never fix it.
            log.error("[revenuecat] tier purchase without league_id attribute -- userId={}, product={}, tx={} — NOT applied",
                appUserId, productId, transactionId);
            auditTierUnattributed(transactionId, "reason=missing_league_attribute product=" + productId
                + " userId=" + appUserId);
            return null;
        }

        String environment = event.path("environment").asText("");
        DomainEventPublisher.publish(new IapTierPurchased(
            transactionId, appUserId, leagueId.trim(), tier, productId, environment));
        log.info("[revenuecat] tier purchase accepted -- userId={}, league={}, tier={}, tx={}, env={}",
            appUserId, leagueId.trim(), tier, transactionId, environment);
        return null;
    }

    private void auditTierUnattributed(String transactionId, String payload) {
        auditLog.recordAs(null, AuditAction.REVENUECAT_TIER_UNATTRIBUTED,
            "revenuecat:tx:" + transactionId, payload, null);
    }

    private static String transactionIdOf(JsonNode event) {
        String transactionId = event.path("transaction_id").asText("");
        return transactionId.isEmpty() ? event.path("id").asText("") : transactionId;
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
