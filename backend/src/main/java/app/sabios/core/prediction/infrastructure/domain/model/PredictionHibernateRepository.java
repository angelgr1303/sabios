package app.sabios.core.prediction.infrastructure.domain.model;

import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link PredictionRepository}.
 *
 * <p>The {@code targetId} filter handles {@code null} explicitly because JPQL
 * doesn't treat {@code = NULL} the same as {@code IS NULL}.
 */
@Service
public class PredictionHibernateRepository
    extends HibernateRepository<Prediction>
    implements PredictionRepository {

    public PredictionHibernateRepository() {
        super(Prediction.class);
    }

    @Override
    public Optional<Prediction> findByUserLeagueTypeTarget(String userId, String leagueId, String type, String targetId) {
        String hql;
        if (targetId == null) {
            hql = "SELECT p FROM Prediction p " +
                  "WHERE p.userId = :userId AND p.leagueId = :leagueId " +
                  "  AND p.type.value = :type AND p.targetId IS NULL";
            return em.createQuery(hql, Prediction.class)
                .setParameter("userId", userId)
                .setParameter("leagueId", leagueId)
                .setParameter("type", type)
                .getResultStream()
                .findFirst();
        }
        hql = "SELECT p FROM Prediction p " +
              "WHERE p.userId = :userId AND p.leagueId = :leagueId " +
              "  AND p.type.value = :type AND p.targetId = :targetId";
        return em.createQuery(hql, Prediction.class)
            .setParameter("userId", userId)
            .setParameter("leagueId", leagueId)
            .setParameter("type", type)
            .setParameter("targetId", targetId)
            .getResultStream()
            .findFirst();
    }

    @Override
    public List<Prediction> findByUserAndLeague(String userId, String leagueId) {
        return em.createQuery(
                "SELECT p FROM Prediction p WHERE p.userId = :userId AND p.leagueId = :leagueId",
                Prediction.class
            )
            .setParameter("userId", userId)
            .setParameter("leagueId", leagueId)
            .getResultList();
    }

    @Override
    public List<Prediction> findByLeagueAndType(String leagueId, String type) {
        return em.createQuery(
                "SELECT p FROM Prediction p WHERE p.leagueId = :leagueId AND p.type.value = :type",
                Prediction.class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("type", type)
            .getResultList();
    }

    @Override
    public List<Prediction> findByLeagueAndUserAndType(String leagueId, String userId, String type) {
        return em.createQuery(
                "SELECT p FROM Prediction p " +
                "WHERE p.leagueId = :leagueId AND p.userId = :userId AND p.type.value = :type",
                Prediction.class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("userId", userId)
            .setParameter("type", type)
            .getResultList();
    }

    @Override
    public List<Prediction> findByType(String type) {
        return em.createQuery(
                "SELECT p FROM Prediction p WHERE p.type.value = :type",
                Prediction.class
            )
            .setParameter("type", type)
            .getResultList();
    }

    @Override
    public List<Prediction> findByMatchIdAcrossLeagues(String matchId) {
        // matchId is stored in targetId for match_exact and match_mvp.
        return em.createQuery(
                "SELECT p FROM Prediction p " +
                "WHERE p.targetId = :matchId " +
                "  AND (p.type.value = :matchExact OR p.type.value = :matchMvp)",
                Prediction.class
            )
            .setParameter("matchId", matchId)
            .setParameter("matchExact", "match_exact")
            .setParameter("matchMvp", "match_mvp")
            .getResultList();
    }

    @Override
    public List<Prediction> findByLeague(String leagueId) {
        return em.createQuery(
                "SELECT p FROM Prediction p WHERE p.leagueId = :leagueId",
                Prediction.class
            )
            .setParameter("leagueId", leagueId)
            .getResultList();
    }

    @Override
    public List<LeaderboardEntry> leaderboard(String leagueId) {
        return em.createQuery(
                "SELECT new app.sabios.core.prediction.application.query.LeaderboardEntry(" +
                "  p.leagueId, p.userId, '', COALESCE(SUM(p.pointsAwarded), 0), 0) " +
                "FROM Prediction p " +
                "WHERE p.leagueId = :leagueId " +
                "GROUP BY p.leagueId, p.userId " +
                "ORDER BY 4 DESC",
                LeaderboardEntry.class
            )
            .setParameter("leagueId", leagueId)
            .getResultList();
    }
}
