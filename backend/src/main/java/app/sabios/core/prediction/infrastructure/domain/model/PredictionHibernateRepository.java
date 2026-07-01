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

import java.util.Collection;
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
    public List<Prediction> findByLeagueAndTypes(String leagueId, Collection<String> types) {
        if (types == null || types.isEmpty()) {
            return List.of();
        }
        return em.createQuery(
                "SELECT p FROM Prediction p WHERE p.leagueId = :leagueId AND p.type.value IN :types",
                Prediction.class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("types", types)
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
    public List<Prediction> findByLeaguesAndTypeAndTarget(Collection<String> leagueIds, String type, String targetId) {
        if (leagueIds == null || leagueIds.isEmpty()) {
            return List.of();
        }
        if (targetId == null) {
            return em.createQuery(
                    "SELECT p FROM Prediction p " +
                    "WHERE p.leagueId IN :leagueIds AND p.type.value = :type AND p.targetId IS NULL",
                    Prediction.class
                )
                .setParameter("leagueIds", leagueIds)
                .setParameter("type", type)
                .getResultList();
        }
        return em.createQuery(
                "SELECT p FROM Prediction p " +
                "WHERE p.leagueId IN :leagueIds AND p.type.value = :type AND p.targetId = :targetId",
                Prediction.class
            )
            .setParameter("leagueIds", leagueIds)
            .setParameter("type", type)
            .setParameter("targetId", targetId)
            .getResultList();
    }

    @Override
    public List<String> findUserIdsWhoPredictedInLeagueForTargets(String leagueId, Collection<String> matchIds) {
        if (matchIds == null || matchIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery(
                "SELECT DISTINCT p.userId FROM Prediction p " +
                "WHERE p.leagueId = :leagueId AND p.targetId IN :matchIds",
                String.class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("matchIds", matchIds)
            .getResultList();
    }

    @Override
    public List<Object[]> matchdayPointsByUser(String leagueId, Collection<String> matchIds) {
        if (matchIds == null || matchIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery(
                "SELECT p.userId, COALESCE(SUM(p.pointsAwarded), 0) " +
                "FROM Prediction p " +
                "WHERE p.leagueId = :leagueId AND p.targetId IN :matchIds " +
                "GROUP BY p.userId " +
                "ORDER BY COALESCE(SUM(p.pointsAwarded), 0) DESC, p.userId ASC",
                Object[].class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("matchIds", matchIds)
            .getResultList();
    }

    @Override
    public List<Prediction> findByMatchIdAcrossLeagues(String matchId) {
        // matchId is stored in targetId for match_exact, match_mvp, match_cards,
        // match_scorer and match_assister.
        return em.createQuery(
                "SELECT p FROM Prediction p " +
                "WHERE p.targetId = :matchId " +
                "  AND p.type.value IN (:matchExact, :matchMvp, :matchCards, :matchScorer, :matchAssister)",
                Prediction.class
            )
            .setParameter("matchId", matchId)
            .setParameter("matchExact", "match_exact")
            .setParameter("matchMvp", "match_mvp")
            .setParameter("matchCards", "match_cards")
            .setParameter("matchScorer", "match_scorer")
            .setParameter("matchAssister", "match_assister")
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

    @Override
    public List<Prediction> findMatchLevelPlatinumByLeagueAndMatch(String leagueId, String matchId) {
        // matchId is stored in targetId for match_cards, match_mvp, match_scorer
        // and match_assister.
        return em.createQuery(
                "SELECT p FROM Prediction p " +
                "WHERE p.leagueId = :leagueId " +
                "  AND p.targetId = :matchId " +
                "  AND p.type.value IN (:cards, :mvp, :scorer, :assister)",
                Prediction.class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("matchId", matchId)
            .setParameter("cards", "match_cards")
            .setParameter("mvp", "match_mvp")
            .setParameter("scorer", "match_scorer")
            .setParameter("assister", "match_assister")
            .getResultList();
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
    public long count() {
        Long n = em.createQuery("SELECT COUNT(p) FROM Prediction p", Long.class).getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countByUser(String userId) {
        Long n = em.createQuery("SELECT COUNT(p) FROM Prediction p WHERE p.userId = :userId", Long.class)
            .setParameter("userId", userId)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public List<LeaderboardEntry> leaderboard(String leagueId) {
        // Single-shot leaderboard projection: joins prediction → user so the
        // displayName comes in the same round-trip, eliminating the per-row
        // user lookup that would otherwise N+1 in the controller.
        return em.createQuery(
                "SELECT new app.sabios.core.prediction.application.query.LeaderboardEntry(" +
                "  p.leagueId, p.userId, u.displayName, u.avatarUrl, COALESCE(SUM(p.pointsAwarded), 0), 0) " +
                "FROM Prediction p, app.sabios.core.user.domain.model.User u " +
                "WHERE p.leagueId = :leagueId " +
                "  AND u.id = p.userId " +
                "GROUP BY p.leagueId, p.userId, u.displayName, u.avatarUrl " +
                "ORDER BY 5 DESC",
                LeaderboardEntry.class
            )
            .setParameter("leagueId", leagueId)
            .getResultList();
    }

    /**
     * Paginated variant — keeps payloads predictable when a league has hundreds
     * of members. Returns the slice {@code [page*size, page*size + size)}
     * ordered by accumulated points desc.
     */
    public List<LeaderboardEntry> leaderboardPage(String leagueId, int page, int size) {
        int safeSize = Math.max(1, size);
        int safePage = Math.max(0, page);
        return em.createQuery(
                "SELECT new app.sabios.core.prediction.application.query.LeaderboardEntry(" +
                "  p.leagueId, p.userId, u.displayName, u.avatarUrl, COALESCE(SUM(p.pointsAwarded), 0), 0) " +
                "FROM Prediction p, app.sabios.core.user.domain.model.User u " +
                "WHERE p.leagueId = :leagueId " +
                "  AND u.id = p.userId " +
                "GROUP BY p.leagueId, p.userId, u.displayName, u.avatarUrl " +
                "ORDER BY 5 DESC",
                LeaderboardEntry.class
            )
            .setParameter("leagueId", leagueId)
            .setFirstResult(safePage * safeSize)
            .setMaxResults(safeSize)
            .getResultList();
    }

    /**
     * Total number of distinct entrants on the leaderboard for {@code leagueId} —
     * paired with {@link #leaderboardPage(String, int, int)} to drive the FE's
     * {@code {rows, total, page, size}} envelope.
     */
    public long leaderboardCount(String leagueId) {
        Long count = em.createQuery(
                "SELECT COUNT(DISTINCT p.userId) " +
                "FROM Prediction p " +
                "WHERE p.leagueId = :leagueId",
                Long.class
            )
            .setParameter("leagueId", leagueId)
            .getSingleResult();
        return count == null ? 0L : count;
    }
}
