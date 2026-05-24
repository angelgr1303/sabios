package app.sabios.core.prediction.infrastructure.domain.model.leaderboard;

import app.sabios.core.prediction.domain.model.leaderboard.LeaderboardSnapshot;
import app.sabios.core.prediction.domain.model.leaderboard.LeaderboardSnapshotRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link LeaderboardSnapshotRepository}.
 */
@Service
public class LeaderboardSnapshotHibernateRepository implements LeaderboardSnapshotRepository {

    @PersistenceContext
    private EntityManager em;

    @Override
    public LeaderboardSnapshot save(LeaderboardSnapshot snapshot) {
        if (em.contains(snapshot)) {
            em.flush();
            return snapshot;
        }
        em.persist(snapshot);
        return snapshot;
    }

    @Override
    public LeaderboardSnapshot merge(LeaderboardSnapshot snapshot) {
        return em.merge(snapshot);
    }

    @Override
    public Optional<LeaderboardSnapshot> findByLeagueUserMatchday(String leagueId, String userId, String matchday) {
        return em.createQuery(
                "SELECT s FROM LeaderboardSnapshot s " +
                "WHERE s.leagueId = :leagueId AND s.userId = :userId AND s.matchday = :matchday",
                LeaderboardSnapshot.class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("userId", userId)
            .setParameter("matchday", matchday)
            .getResultStream()
            .findFirst();
    }

    @Override
    public List<LeaderboardSnapshot> findByLeague(String leagueId) {
        return em.createQuery(
                "SELECT s FROM LeaderboardSnapshot s " +
                "WHERE s.leagueId = :leagueId " +
                "ORDER BY s.matchday, s.position",
                LeaderboardSnapshot.class
            )
            .setParameter("leagueId", leagueId)
            .getResultList();
    }
}
