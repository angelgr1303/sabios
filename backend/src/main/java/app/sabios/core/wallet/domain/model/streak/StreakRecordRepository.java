package app.sabios.core.wallet.domain.model.streak;

import java.util.Optional;

/**
 * Repository for {@link StreakRecord}. One record per
 * (user, league, competition).
 */
public interface StreakRecordRepository {

    StreakRecord save(StreakRecord record);

    Optional<StreakRecord> findFor(String userId, String leagueId, String competitionCode);
}
