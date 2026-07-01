package app.sabios.core.wallet.domain.model.coin;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Domain-facing repository for {@link CoinLedgerEntry}. The Hibernate impl
 * lives in {@code infrastructure/domain/model/coin/}.
 */
public interface CoinLedgerEntryRepository {

    CoinLedgerEntry save(CoinLedgerEntry entry);

    /** Sum of all signed deltas for the user (the authoritative balance). */
    int balanceFor(String userId);

    /** True if a ledger entry already exists for this idempotency triple. */
    boolean existsByRef(String userId, String refType, String refId);

    /** Newest-first page of the user's ledger entries. */
    List<CoinLedgerEntry> pageForUser(String userId, int limit, int offset);

    /**
     * Number of the user's ledger entries with the given {@code reason} created
     * at or after {@code since}. Powers the daily rewarded-video cap (count
     * today's {@code reward_video} credits).
     */
    int countByUserAndReasonSince(String userId, String reason, LocalDateTime since);
}
