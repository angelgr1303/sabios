package app.sabios.core.wallet.command;

import app.sabios.core.wallet.application.command.ClaimVideoRewardHandler;
import app.sabios.core.wallet.domain.command.ClaimVideoReward;
import app.sabios.core.wallet.domain.exception.DailyVideoRewardCapReachedException;
import app.sabios.core.wallet.domain.model.account.CoinAccount;
import app.sabios.core.wallet.domain.model.account.CoinAccountRepository;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntry;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntryRepository;
import app.sabios.core.wallet.infrastructure.config.CoinRewardConfig;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Behavioural tests for {@link ClaimVideoRewardHandler}: it credits the fixed
 * rewarded-video amount and enforces the authoritative daily cap. Backed by
 * lightweight in-memory fakes — no Spring, no DB.
 */
class ClaimVideoRewardHandlerTest {

    private static final String USER = "u1";
    private static final int REWARD = 15;
    private static final int CAP = 3;

    @Test
    void credits_the_fixed_reward_and_decrements_remaining_up_to_the_cap() {
        Fixture f = new Fixture();

        for (int i = 1; i <= CAP; i++) {
            Map<?, ?> res = (Map<?, ?>) f.handler().handle(new ClaimVideoReward(USER));
            assertThat(res.get("applied")).isEqualTo(true);
            assertThat(res.get("granted")).isEqualTo(REWARD);
            assertThat(res.get("usedToday")).isEqualTo(i);
            assertThat(res.get("remaining")).isEqualTo(CAP - i);
            assertThat(res.get("balance")).isEqualTo(REWARD * i);
        }

        assertThat(f.ledger.saved).hasSize(CAP);
    }

    @Test
    void rejects_the_fourth_claim_of_the_day_and_does_not_credit() {
        Fixture f = new Fixture();
        for (int i = 1; i <= CAP; i++) {
            f.handler().handle(new ClaimVideoReward(USER));
        }

        assertThatThrownBy(() -> f.handler().handle(new ClaimVideoReward(USER)))
            .isInstanceOf(DailyVideoRewardCapReachedException.class)
            .hasFieldOrPropertyWithValue("code", "VIDEO_REWARD_CAP_REACHED");

        // No extra ledger row / balance change beyond the 3 allowed claims.
        assertThat(f.ledger.saved).hasSize(CAP);
        assertThat(f.accounts.findBy(USER).orElseThrow().balance()).isEqualTo(REWARD * CAP);
    }

    // ── fixtures / fakes ────────────────────────────────────────────────

    private static final class Fixture {
        final InMemoryAccounts accounts = new InMemoryAccounts();
        final InMemoryLedger ledger = new InMemoryLedger();
        final CoinRewardConfig rewards = mock(CoinRewardConfig.class);
        final Clock clock = Clock.fixed(Instant.now(), ZoneId.systemDefault());

        Fixture() {
            when(rewards.videoReward()).thenReturn(REWARD);
            when(rewards.videoDailyCap()).thenReturn(CAP);
        }

        ClaimVideoRewardHandler handler() {
            return new ClaimVideoRewardHandler(accounts, ledger, rewards, clock);
        }
    }

    private static final class InMemoryAccounts implements CoinAccountRepository {
        private final List<CoinAccount> store = new ArrayList<>();

        @Override
        public CoinAccount save(CoinAccount account) {
            store.removeIf(a -> a.id().equals(account.id()));
            store.add(account);
            return account;
        }

        @Override
        public Optional<CoinAccount> findBy(String userId) {
            return store.stream().filter(a -> a.id().equals(userId)).findFirst();
        }
    }

    private static final class InMemoryLedger implements CoinLedgerEntryRepository {
        final List<CoinLedgerEntry> saved = new ArrayList<>();

        @Override
        public CoinLedgerEntry save(CoinLedgerEntry entry) {
            saved.add(entry);
            return entry;
        }

        @Override
        public int balanceFor(String userId) {
            return saved.stream().filter(e -> e.userId().equals(userId)).mapToInt(CoinLedgerEntry::delta).sum();
        }

        @Override
        public boolean existsByRef(String userId, String refType, String refId) {
            return saved.stream().anyMatch(e ->
                e.userId().equals(userId) && e.refType().equals(refType) && e.refId().equals(refId));
        }

        @Override
        public List<CoinLedgerEntry> pageForUser(String userId, int limit, int offset) {
            return saved.stream().filter(e -> e.userId().equals(userId)).toList();
        }

        @Override
        public int countByUserAndReasonSince(String userId, String reason, LocalDateTime since) {
            return (int) saved.stream()
                .filter(e -> e.userId().equals(userId))
                .filter(e -> e.reason().value().equals(reason))
                .filter(e -> !e.createdAt().isBefore(since))
                .count();
        }
    }
}
