package app.sabios.core.prediction.domain.model.leaderboard;

import java.util.List;
import java.util.Optional;

/**
 * Repository for {@link LeaderboardSnapshot} read-model.
 */
public interface LeaderboardSnapshotRepository {

    LeaderboardSnapshot save(LeaderboardSnapshot snapshot);

    LeaderboardSnapshot merge(LeaderboardSnapshot snapshot);

    Optional<LeaderboardSnapshot> findByLeagueUserMatchday(String leagueId, String userId, String matchday);

    List<LeaderboardSnapshot> findByLeague(String leagueId);
}
