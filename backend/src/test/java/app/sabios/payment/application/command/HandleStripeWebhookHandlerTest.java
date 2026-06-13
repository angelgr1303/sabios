package app.sabios.payment.application.command;

import app.sabios.payment.domain.InvalidStripeSignatureException;
import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.payment.domain.command.HandleStripeWebhook;
import app.sabios.payment.domain.event.EntitlementUpgradedToPro;
import app.sabios.payment.domain.model.CheckoutSession;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.payment.infrastructure.StripeClient;
import app.sabios.shared.ddd.DomainEvent;
import app.sabios.shared.ddd.DomainEventPublisher;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.model.checkout.Session;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Covers the Stripe webhook handler:
 * <ul>
 *   <li>Happy path: {@code checkout.session.completed} → aggregate transitions to
 *       {@code completed} and publishes {@link EntitlementUpgradedToPro}.</li>
 *   <li>Idempotency: second delivery is a no-op (no second event, no double save).</li>
 *   <li>Signature failure: {@link InvalidStripeSignatureException} is raised.</li>
 * </ul>
 *
 * <p>{@link StripeClient} is subclassed to return a controllable {@link Event}
 * stub built with reflection (the deserialized object is a real
 * {@code com.stripe.model.checkout.Session} populated via setters).
 */
class HandleStripeWebhookHandlerTest {

    private final List<DomainEvent<?>> collected = new ArrayList<>();

    @BeforeEach
    void bindPublisher() {
        DomainEventPublisher.bind();
        // Spring's publisher isn't initialised in this unit test; queue is enough.
    }

    @AfterEach
    void unbindPublisher() {
        // Drain remaining events into our collector then unbind.
        try {
            Field queueField = DomainEventPublisher.class.getDeclaredField("QUEUE");
            queueField.setAccessible(true);
            @SuppressWarnings("unchecked")
            ThreadLocal<java.util.Deque<DomainEvent<?>>> tl =
                (ThreadLocal<java.util.Deque<DomainEvent<?>>>) queueField.get(null);
            java.util.Deque<DomainEvent<?>> q = tl.get();
            if (q != null) collected.addAll(q);
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
        DomainEventPublisher.unbind();
    }

    @Test
    void happy_path_marks_completed_and_publishes_upgrade_event() throws Exception {
        CheckoutSessionRepository repo = new InMemoryRepo();

        // Seed a pending aggregate that matches the Stripe session id.
        var createCmd = new CreateCheckoutSession("agg-1", "league-1", "user-1", "pro");
        var aggregate = new CheckoutSession(createCmd, "cs_test_42", "https://stripe.test/cs_test_42");
        repo.save(aggregate);
        collected.clear(); // discard creation event

        Session stripeSession = stripeSessionWith("cs_test_42", "league-1", "user-1");
        Event event = eventWith("checkout.session.completed", stripeSession);

        StripeClient client = new StripeClient("k", "p", "pl", "cs", "cm", "cl", "s", "c", "w") {
            @Override
            public Event verifyWebhook(String payload, String signature) {
                return event;
            }
        };

        var handler = new HandleStripeWebhookHandler(client, repo);
        handler.handle(new HandleStripeWebhook("{}", "sig"));

        // Aggregate is now completed.
        CheckoutSession reloaded = repo.findByStripeSessionId("cs_test_42").orElseThrow();
        assertThat(reloaded.status().isCompleted()).isTrue();
        assertThat(reloaded.completedAt()).isNotNull();

        // The EntitlementUpgradedToPro event was published.
        // Drain the queue into our collector for assertion.
        drainPublisherQueue();
        assertThat(collected).anyMatch(e -> e instanceof EntitlementUpgradedToPro);
        EntitlementUpgradedToPro upgrade = (EntitlementUpgradedToPro) collected.stream()
            .filter(e -> e instanceof EntitlementUpgradedToPro).findFirst().orElseThrow();
        assertThat(upgrade.leagueId()).isEqualTo("league-1");
        assertThat(upgrade.userId()).isEqualTo("user-1");
        assertThat(upgrade.stripeSessionId()).isEqualTo("cs_test_42");
    }

    @Test
    void second_delivery_is_a_no_op() throws Exception {
        InMemoryRepo repo = new InMemoryRepo();

        // Seed already-completed aggregate.
        var createCmd = new CreateCheckoutSession("agg-2", "league-2", "user-2", "pro");
        var aggregate = new CheckoutSession(createCmd, "cs_already_done", "u");
        aggregate.markCompleted(LocalDateTime.now().minusMinutes(5));
        repo.save(aggregate);
        collected.clear();
        drainPublisherQueue();
        collected.clear();

        Session stripeSession = stripeSessionWith("cs_already_done", "league-2", "user-2");
        Event event = eventWith("checkout.session.completed", stripeSession);

        AtomicBoolean savedAgain = new AtomicBoolean(false);
        CheckoutSessionRepository spying = new CheckoutSessionRepository() {
            @Override public CheckoutSession save(CheckoutSession s) { savedAgain.set(true); return repo.save(s); }
            @Override public CheckoutSession find(String id) { return repo.find(id); }
            @Override public Optional<CheckoutSession> findBy(String id) { return repo.findBy(id); }
            @Override public Optional<CheckoutSession> findByStripeSessionId(String sid) { return repo.findByStripeSessionId(sid); }
            @Override public List<CheckoutSession> findByLeague(String leagueId) { return repo.findByLeague(leagueId); }
            @Override public long count() { return repo.count(); }
            @Override public long countByStatus(String status) { return repo.countByStatus(status); }
            @Override public long countCompletedSince(java.time.LocalDateTime since) { return repo.countCompletedSince(since); }
            @Override public List<CheckoutSession> findPage(String status, int page, int size) { return repo.findPage(status, page, size); }
            @Override public long countPage(String status) { return repo.countPage(status); }
            @Override public long sumRevenueFromCompleted(int proPriceEur, int platPriceEur) { return repo.sumRevenueFromCompleted(proPriceEur, platPriceEur); }
        };

        StripeClient client = new StripeClient("k", "p", "pl", "cs", "cm", "cl", "s", "c", "w") {
            @Override
            public Event verifyWebhook(String payload, String signature) {
                return event;
            }
        };

        var handler = new HandleStripeWebhookHandler(client, spying);
        handler.handle(new HandleStripeWebhook("{}", "sig"));

        // No second save.
        assertThat(savedAgain).isFalse();
        // No second EntitlementUpgradedToPro event.
        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof EntitlementUpgradedToPro);
    }

    @Test
    void invalid_signature_throws() {
        StripeClient client = new StripeClient("k", "p", "pl", "cs", "cm", "cl", "s", "c", "w") {
            @Override
            public Event verifyWebhook(String payload, String signature) throws SignatureVerificationException {
                throw new SignatureVerificationException("bad signature", "sig");
            }
        };
        var handler = new HandleStripeWebhookHandler(client, new InMemoryRepo());

        assertThatThrownBy(() -> handler.handle(new HandleStripeWebhook("{}", "sig")))
            .isInstanceOf(InvalidStripeSignatureException.class);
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

    private static Session stripeSessionWith(String id, String leagueId, String userId) {
        Session s = new Session();
        s.setId(id);
        s.setClientReferenceId(leagueId);
        Map<String, String> meta = new HashMap<>();
        meta.put("leagueId", leagueId);
        meta.put("userId", userId);
        s.setMetadata(meta);
        return s;
    }

    private static Event eventWith(String type, Session deserialized) {
        // The Event#getDataObjectDeserializer() returns an EventDataObjectDeserializer.
        // We construct a stubbed deserializer with Mockito and wire it onto the Event.
        EventDataObjectDeserializer deserializer = mock(EventDataObjectDeserializer.class);
        when(deserializer.getObject()).thenReturn(Optional.of(deserialized));

        Event event = mock(Event.class);
        when(event.getType()).thenReturn(type);
        when(event.getDataObjectDeserializer()).thenReturn(deserializer);
        return event;
    }

    // --- in-memory repo --------------------------------------------------------

    private static class InMemoryRepo implements CheckoutSessionRepository {
        private final Map<String, CheckoutSession> byId = new HashMap<>();
        private final Map<String, CheckoutSession> byStripeId = new HashMap<>();

        @Override public CheckoutSession save(CheckoutSession s) {
            byId.put(s.id(), s);
            byStripeId.put(s.stripeSessionId(), s);
            return s;
        }
        @Override public CheckoutSession find(String id) {
            CheckoutSession s = byId.get(id);
            if (s == null) throw new RuntimeException("not found: " + id);
            return s;
        }
        @Override public Optional<CheckoutSession> findBy(String id) {
            return Optional.ofNullable(byId.get(id));
        }
        @Override public Optional<CheckoutSession> findByStripeSessionId(String sid) {
            return Optional.ofNullable(byStripeId.get(sid));
        }
        @Override public List<CheckoutSession> findByLeague(String leagueId) {
            return byId.values().stream().filter(s -> leagueId.equals(s.leagueId())).toList();
        }
        @Override public long count() { return byId.size(); }
        @Override public long countByStatus(String status) { return 0L; }
        @Override public long countCompletedSince(java.time.LocalDateTime since) { return 0L; }
        @Override public List<CheckoutSession> findPage(String status, int page, int size) { return List.of(); }
        @Override public long countPage(String status) { return 0L; }
        @Override public long sumRevenueFromCompleted(int proPriceEur, int platPriceEur) { return 0L; }
    }
}
