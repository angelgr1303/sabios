package app.sabios.core.wallet.infrastructure.domain.model.coin;

import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntry;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntryRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Hibernate implementation of {@link CoinLedgerEntryRepository}.
 */
@Service
public class CoinLedgerEntryHibernateRepository
    extends HibernateRepository<CoinLedgerEntry>
    implements CoinLedgerEntryRepository {

    public CoinLedgerEntryHibernateRepository() {
        super(CoinLedgerEntry.class);
    }

    @Override
    public int balanceFor(String userId) {
        Long sum = em.createQuery(
                "SELECT COALESCE(SUM(e.delta), 0) FROM CoinLedgerEntry e WHERE e.userId = :userId",
                Long.class)
            .setParameter("userId", userId)
            .getSingleResult();
        return sum == null ? 0 : sum.intValue();
    }

    @Override
    public boolean existsByRef(String userId, String refType, String refId) {
        Long count = em.createQuery(
                "SELECT COUNT(e) FROM CoinLedgerEntry e " +
                "WHERE e.userId = :userId AND e.refType = :refType AND e.refId = :refId",
                Long.class)
            .setParameter("userId", userId)
            .setParameter("refType", refType)
            .setParameter("refId", refId)
            .getSingleResult();
        return count != null && count > 0;
    }

    @Override
    public List<CoinLedgerEntry> pageForUser(String userId, int limit, int offset) {
        return em.createQuery(
                "SELECT e FROM CoinLedgerEntry e WHERE e.userId = :userId ORDER BY e.createdAt DESC",
                CoinLedgerEntry.class)
            .setParameter("userId", userId)
            .setFirstResult(Math.max(offset, 0))
            .setMaxResults(Math.max(limit, 1))
            .getResultList();
    }

    @Override
    public int countByUserAndReasonSince(String userId, String reason, LocalDateTime since) {
        Long count = em.createQuery(
                "SELECT COUNT(e) FROM CoinLedgerEntry e " +
                "WHERE e.userId = :userId AND e.reason.value = :reason AND e.createdAt >= :since",
                Long.class)
            .setParameter("userId", userId)
            .setParameter("reason", reason)
            .setParameter("since", since)
            .getSingleResult();
        return count == null ? 0 : count.intValue();
    }
}
