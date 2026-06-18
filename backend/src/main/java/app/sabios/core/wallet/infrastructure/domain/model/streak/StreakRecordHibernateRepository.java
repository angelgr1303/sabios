package app.sabios.core.wallet.infrastructure.domain.model.streak;

import app.sabios.core.wallet.domain.model.streak.StreakRecord;
import app.sabios.core.wallet.domain.model.streak.StreakRecordRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link StreakRecordRepository}.
 */
@Service
public class StreakRecordHibernateRepository
    extends HibernateRepository<StreakRecord>
    implements StreakRecordRepository {

    public StreakRecordHibernateRepository() {
        super(StreakRecord.class);
    }

    @Override
    public Optional<StreakRecord> findFor(String userId, String leagueId, String competitionCode) {
        List<StreakRecord> rows = em.createQuery(
                "SELECT s FROM StreakRecord s " +
                "WHERE s.userId = :userId AND s.leagueId = :leagueId AND s.competitionCode = :competitionCode",
                StreakRecord.class)
            .setParameter("userId", userId)
            .setParameter("leagueId", leagueId)
            .setParameter("competitionCode", competitionCode)
            .setMaxResults(1)
            .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(rows.get(0));
    }
}
