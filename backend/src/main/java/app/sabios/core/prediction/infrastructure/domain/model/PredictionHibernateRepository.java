package app.sabios.core.prediction.infrastructure.domain.model;

import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.application.query.MatchPredictionView;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.beans.factory.annotation.Autowired;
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

    @Autowired
    private PredictionPayloads payloads;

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
    public List<MatchPredictionView> findMatchExactByLeagueAndMatch(String leagueId, String matchId) {
        // Fetch predictions + displayName via a JPQL join against User.
        // Tuple shape: [predictionId, userId, displayName, payloadJson, points, lockedAt, isJoker]
        List<Object[]> rows = em.createQuery(
                "SELECT p.id, p.userId, u.displayName, p.payloadJson, p.pointsAwarded, p.lockedAt, p.isJoker " +
                "FROM Prediction p, User u " +
                "WHERE p.leagueId = :leagueId " +
                "  AND p.targetId = :matchId " +
                "  AND p.type.value = 'match_exact' " +
                "  AND u.id = p.userId " +
                "ORDER BY u.displayName",
                Object[].class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("matchId", matchId)
            .getResultList();

        return rows.stream().map(this::toMatchView).toList();
    }

    private MatchPredictionView toMatchView(Object[] row) {
        String predictionId = (String) row[0];
        String userId = (String) row[1];
        String displayName = (String) row[2];
        String payloadJson = (String) row[3];
        Integer points = (Integer) row[4];
        java.time.LocalDateTime lockedAt = (java.time.LocalDateTime) row[5];
        Boolean joker = (Boolean) row[6];

        Integer home = null, away = null;
        try {
            MatchExactPayload p = (MatchExactPayload) payloads.deserialize(payloadJson, app.sabios.core.prediction.domain.model.PredictionType.matchExact());
            home = p.homeGoals();
            away = p.awayGoals();
        } catch (Exception ignored) { /* malformed payload — leave nulls */ }

        return new MatchPredictionView(predictionId, userId, displayName, home, away, points, lockedAt != null, joker);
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
