package app.sabios.payment.application.command;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.payment.domain.InvalidRevenueCatSecretException;
import app.sabios.payment.domain.command.HandleRevenueCatWebhook;
import app.sabios.payment.domain.event.IapCoinsPurchased;
import app.sabios.payment.domain.event.IapTierPurchased;
import app.sabios.shared.ddd.DomainEvent;
import app.sabios.shared.ddd.DomainEventPublisher;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

/**
 * Covers the RevenueCat webhook handler, with focus on the league-tier branch:
 * <ul>
 *   <li>{@code app.sabios.tier.*} product → publishes {@link IapTierPurchased}
 *       with the league read from the {@code league_id} subscriber attribute.</li>
 *   <li>Missing league attribute / anonymous user / unknown tier product →
 *       no event, audited, and NO exception (the webhook must answer 200).</li>
 *   <li>Coin products keep publishing {@link IapCoinsPurchased} (regression).</li>
 *   <li>Secret verification stays fail-closed.</li>
 * </ul>
 */
class HandleRevenueCatWebhookHandlerTest {

    private static final String SECRET = "s3cret";

    private final List<DomainEvent<?>> collected = new ArrayList<>();
    private final AuditLog auditLog = mock(AuditLog.class);
    private final HandleRevenueCatWebhookHandler handler =
        new HandleRevenueCatWebhookHandler(new ObjectMapper(), auditLog, SECRET);

    @BeforeEach
    void bindPublisher() {
        DomainEventPublisher.bind();
        // Spring's publisher isn't initialised in this unit test; queue is enough.
    }

    @AfterEach
    void unbindPublisher() throws Exception {
        drainPublisherQueue();
        DomainEventPublisher.unbind();
    }

    @Test
    void tier_purchase_publishes_event_with_league_from_subscriber_attributes() throws Exception {
        String payload = """
            {"event": {
              "type": "NON_RENEWING_PURCHASE",
              "product_id": "app.sabios.tier.platinum",
              "app_user_id": "user-1",
              "transaction_id": "tx-100",
              "environment": "PRODUCTION",
              "subscriber_attributes": {
                "league_id": {"value": "league-9", "updated_at_ms": 1750000000000}
              }
            }}""";

        handler.handle(new HandleRevenueCatWebhook(payload, SECRET));

        drainPublisherQueue();
        IapTierPurchased event = (IapTierPurchased) collected.stream()
            .filter(e -> e instanceof IapTierPurchased).findFirst().orElseThrow();
        assertThat(event.transactionId()).isEqualTo("tx-100");
        assertThat(event.userId()).isEqualTo("user-1");
        assertThat(event.leagueId()).isEqualTo("league-9");
        assertThat(event.tier()).isEqualTo("platinum");
        assertThat(event.productId()).isEqualTo("app.sabios.tier.platinum");
        assertThat(event.environment()).isEqualTo("PRODUCTION");
        verifyNoInteractions(auditLog);
    }

    @Test
    void tier_purchase_without_league_attribute_is_audited_and_not_published() throws Exception {
        String payload = """
            {"event": {
              "type": "NON_RENEWING_PURCHASE",
              "product_id": "app.sabios.tier.pro",
              "app_user_id": "user-2",
              "transaction_id": "tx-101",
              "environment": "PRODUCTION"
            }}""";

        // Must NOT throw: the webhook has to answer 200 (a retry can't fix it).
        handler.handle(new HandleRevenueCatWebhook(payload, SECRET));

        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof IapTierPurchased);
        verify(auditLog).recordAs(isNull(), eq(AuditAction.REVENUECAT_TIER_UNATTRIBUTED),
            eq("revenuecat:tx:tx-101"), contains("missing_league_attribute"), isNull());
    }

    @Test
    void tier_purchase_with_anonymous_user_is_audited_and_not_published() throws Exception {
        String payload = """
            {"event": {
              "type": "NON_RENEWING_PURCHASE",
              "product_id": "app.sabios.tier.pro",
              "app_user_id": "$RCAnonymousID:abc",
              "transaction_id": "tx-102",
              "subscriber_attributes": {
                "league_id": {"value": "league-9", "updated_at_ms": 1750000000000}
              }
            }}""";

        handler.handle(new HandleRevenueCatWebhook(payload, SECRET));

        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof IapTierPurchased);
        verify(auditLog).recordAs(isNull(), eq(AuditAction.REVENUECAT_TIER_UNATTRIBUTED),
            eq("revenuecat:tx:tx-102"), contains("anonymous_user"), isNull());
    }

    @Test
    void unknown_tier_product_is_audited_and_not_published() throws Exception {
        String payload = """
            {"event": {
              "type": "NON_RENEWING_PURCHASE",
              "product_id": "app.sabios.tier.diamond",
              "app_user_id": "user-3",
              "transaction_id": "tx-103"
            }}""";

        handler.handle(new HandleRevenueCatWebhook(payload, SECRET));

        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof IapTierPurchased);
        verify(auditLog).recordAs(isNull(), eq(AuditAction.REVENUECAT_TIER_UNATTRIBUTED),
            eq("revenuecat:tx:tx-103"), contains("unknown_product"), isNull());
    }

    @Test
    void coin_purchase_still_publishes_coins_event() throws Exception {
        String payload = """
            {"event": {
              "type": "NON_RENEWING_PURCHASE",
              "product_id": "app.sabios.coins.medium",
              "app_user_id": "user-4",
              "transaction_id": "tx-104",
              "environment": "SANDBOX"
            }}""";

        handler.handle(new HandleRevenueCatWebhook(payload, SECRET));

        drainPublisherQueue();
        IapCoinsPurchased event = (IapCoinsPurchased) collected.stream()
            .filter(e -> e instanceof IapCoinsPurchased).findFirst().orElseThrow();
        assertThat(event.coinPack()).isEqualTo("medium");
        assertThat(event.userId()).isEqualTo("user-4");
        assertThat(event.transactionId()).isEqualTo("tx-104");
    }

    @Test
    void non_purchase_event_type_is_ignored() throws Exception {
        String payload = """
            {"event": {
              "type": "CANCELLATION",
              "product_id": "app.sabios.tier.pro",
              "app_user_id": "user-5",
              "transaction_id": "tx-105"
            }}""";

        handler.handle(new HandleRevenueCatWebhook(payload, SECRET));

        drainPublisherQueue();
        assertThat(collected).isEmpty();
        verifyNoInteractions(auditLog);
    }

    @Test
    void invalid_secret_throws() {
        assertThatThrownBy(() -> handler.handle(new HandleRevenueCatWebhook("{}", "wrong")))
            .isInstanceOf(InvalidRevenueCatSecretException.class);
        // Fail closed: without a configured secret NOTHING is processed.
        assertThatThrownBy(() -> new HandleRevenueCatWebhookHandler(new ObjectMapper(), auditLog, "")
                .handle(new HandleRevenueCatWebhook("{}", "anything")))
            .isInstanceOf(InvalidRevenueCatSecretException.class);
    }

    // --- helpers ---------------------------------------------------------------

    private void drainPublisherQueue() throws Exception {
        Field queueField = DomainEventPublisher.class.getDeclaredField("QUEUE");
        queueField.setAccessible(true);
        @SuppressWarnings("unchecked")
        ThreadLocal<java.util.Deque<DomainEvent<?>>> tl =
            (ThreadLocal<java.util.Deque<DomainEvent<?>>>) queueField.get(null);
        java.util.Deque<DomainEvent<?>> q = tl.get();
        if (q != null) {
            DomainEvent<?> ev;
            while ((ev = q.poll()) != null) collected.add(ev);
        }
    }
}
