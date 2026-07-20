package app.sabios.payment.application.command;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.core.league.application.LeagueSeasonState;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.payment.domain.command.RecordIapTierPurchase;
import app.sabios.payment.domain.event.EntitlementUpgradedToPro;
import app.sabios.payment.domain.model.IapTierPurchase;
import app.sabios.payment.domain.model.IapTierPurchaseRepository;
import app.sabios.payment.domain.model.IapTierPurchaseStatus;
import app.sabios.shared.ddd.DomainEvent;
import app.sabios.shared.ddd.DomainEventPublisher;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Covers {@link RecordIapTierPurchaseHandler}:
 * <ul>
 *   <li>Happy path: purchase recorded as {@code applied} and the SAME
 *       {@link EntitlementUpgradedToPro} the Stripe path emits is published
 *       (session ref {@code revenuecat:<tx>}).</li>
 *   <li>Idempotency: an already-recorded transaction id is a no-op.</li>
 *   <li>Guards: archived league / tier already active / unknown league are
 *       recorded as skipped + audited — never thrown (user already paid).</li>
 * </ul>
 */
class RecordIapTierPurchaseHandlerTest {

    private final List<DomainEvent<?>> collected = new ArrayList<>();

    private final InMemoryRepo repo = new InMemoryRepo();
    private final LeagueRepository leagues = mock(LeagueRepository.class);
    private final LeagueSeasonState seasonState = mock(LeagueSeasonState.class);
    private final AuditLog auditLog = mock(AuditLog.class);
    private final RecordIapTierPurchaseHandler handler =
        new RecordIapTierPurchaseHandler(repo, leagues, seasonState, auditLog);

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
    void happy_path_records_applied_and_publishes_upgrade_event() throws Exception {
        leagueWithTier("league-1", LeagueTier.free(), false);

        handler.handle(command("tx-1", "league-1", "platinum"));

        IapTierPurchase saved = repo.byTransactionId("tx-1");
        assertThat(saved.status().isApplied()).isTrue();
        assertThat(saved.leagueId()).isEqualTo("league-1");
        assertThat(saved.tier()).isEqualTo("platinum");

        drainPublisherQueue();
        EntitlementUpgradedToPro upgrade = (EntitlementUpgradedToPro) collected.stream()
            .filter(e -> e instanceof EntitlementUpgradedToPro).findFirst().orElseThrow();
        assertThat(upgrade.stripeSessionId()).isEqualTo("revenuecat:tx-1");
        assertThat(upgrade.leagueId()).isEqualTo("league-1");
        assertThat(upgrade.userId()).isEqualTo("user-1");
        assertThat(upgrade.tier()).isEqualTo("platinum");
        verifyNoInteractions(auditLog);
    }

    @Test
    void duplicate_transaction_is_a_no_op() throws Exception {
        leagueWithTier("league-1", LeagueTier.free(), false);
        handler.handle(command("tx-2", "league-1", "pro"));
        drainPublisherQueue();
        collected.clear();
        long savedBefore = repo.count();

        handler.handle(command("tx-2", "league-1", "pro"));

        assertThat(repo.count()).isEqualTo(savedBefore);
        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof EntitlementUpgradedToPro);
    }

    @Test
    void archived_league_is_recorded_skipped_and_audited() throws Exception {
        leagueWithTier("league-2", LeagueTier.free(), true);

        // Must NOT throw — the user paid; the row + audit are the review queue.
        handler.handle(command("tx-3", "league-2", "pro"));

        IapTierPurchase saved = repo.byTransactionId("tx-3");
        assertThat(saved.status().value()).isEqualTo(IapTierPurchaseStatus.SKIPPED_ARCHIVED);
        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof EntitlementUpgradedToPro);
        verify(auditLog).recordAs(isNull(), eq(AuditAction.REVENUECAT_TIER_UPGRADE_SKIPPED),
            eq("league:league-2"), contains(IapTierPurchaseStatus.SKIPPED_ARCHIVED), isNull());
    }

    @Test
    void already_at_tier_is_recorded_skipped_and_audited() throws Exception {
        leagueWithTier("league-3", LeagueTier.pro(), false);

        handler.handle(command("tx-4", "league-3", "pro"));

        IapTierPurchase saved = repo.byTransactionId("tx-4");
        assertThat(saved.status().value()).isEqualTo(IapTierPurchaseStatus.SKIPPED_ALREADY_TIER);
        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof EntitlementUpgradedToPro);
        verify(auditLog).recordAs(isNull(), eq(AuditAction.REVENUECAT_TIER_UPGRADE_SKIPPED),
            eq("league:league-3"), contains(IapTierPurchaseStatus.SKIPPED_ALREADY_TIER), isNull());
    }

    @Test
    void pro_purchase_on_platinum_league_never_downgrades() throws Exception {
        leagueWithTier("league-4", LeagueTier.platinum(), false);

        handler.handle(command("tx-5", "league-4", "pro"));

        IapTierPurchase saved = repo.byTransactionId("tx-5");
        assertThat(saved.status().value()).isEqualTo(IapTierPurchaseStatus.SKIPPED_ALREADY_TIER);
        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof EntitlementUpgradedToPro);
    }

    @Test
    void pro_league_can_still_buy_platinum_at_full_price() throws Exception {
        // Mirrors the web FAQ: PRO → PLATINUM is a separate full-price purchase.
        leagueWithTier("league-5", LeagueTier.pro(), false);

        handler.handle(command("tx-6", "league-5", "platinum"));

        assertThat(repo.byTransactionId("tx-6").status().isApplied()).isTrue();
        drainPublisherQueue();
        assertThat(collected).anyMatch(e -> e instanceof EntitlementUpgradedToPro);
    }

    @Test
    void unknown_league_is_recorded_skipped_and_audited() throws Exception {
        when(leagues.findBy("league-x")).thenReturn(Optional.empty());

        handler.handle(command("tx-7", "league-x", "pro"));

        IapTierPurchase saved = repo.byTransactionId("tx-7");
        assertThat(saved.status().value()).isEqualTo(IapTierPurchaseStatus.SKIPPED_UNKNOWN_LEAGUE);
        drainPublisherQueue();
        assertThat(collected).noneMatch(e -> e instanceof EntitlementUpgradedToPro);
        verify(auditLog).recordAs(isNull(), eq(AuditAction.REVENUECAT_TIER_UPGRADE_SKIPPED),
            eq("league:league-x"), contains(IapTierPurchaseStatus.SKIPPED_UNKNOWN_LEAGUE), isNull());
    }

    // --- helpers ---------------------------------------------------------------

    private static RecordIapTierPurchase command(String tx, String leagueId, String tier) {
        return new RecordIapTierPurchase(UUID.randomUUID().toString(), tx, "user-1",
            leagueId, tier, "app.sabios.tier." + tier, "PRODUCTION");
    }

    private void leagueWithTier(String leagueId, LeagueTier tier, boolean seasonFinished) {
        League league = mock(League.class);
        when(league.tier()).thenReturn(tier);
        when(leagues.findBy(leagueId)).thenReturn(Optional.of(league));
        when(seasonState.seasonFinished(league)).thenReturn(seasonFinished);
    }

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

    // --- in-memory repo --------------------------------------------------------

    private static class InMemoryRepo implements IapTierPurchaseRepository {
        private final Map<String, IapTierPurchase> byId = new HashMap<>();

        @Override public IapTierPurchase save(IapTierPurchase p) {
            byId.put(p.id(), p);
            return p;
        }
        @Override public IapTierPurchase find(String id) {
            IapTierPurchase p = byId.get(id);
            if (p == null) throw new RuntimeException("not found: " + id);
            return p;
        }
        @Override public Optional<IapTierPurchase> findBy(String id) {
            return Optional.ofNullable(byId.get(id));
        }
        @Override public boolean existsByTransactionId(String transactionId) {
            return byId.values().stream().anyMatch(p -> transactionId.equals(p.transactionId()));
        }

        long count() { return byId.size(); }
        IapTierPurchase byTransactionId(String tx) {
            return byId.values().stream()
                .filter(p -> tx.equals(p.transactionId()))
                .findFirst().orElseThrow();
        }
    }
}
