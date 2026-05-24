package app.sabios.core.prediction.application.query.stats;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

/**
 * Query service that computes user statistics from prediction and leaderboard data.
 *
 * <p>Uses HQL aggregate queries where possible to avoid loading full entity
 * graphs into memory.
 */
@Service
@Transactional(readOnly = true)
public class UserStatsQueryService {

    @PersistenceContext
    private EntityManager em;

    private final PredictionRepository predictionRepository;
    private final LeagueRepository leagueRepository;

    public UserStatsQueryService(
        PredictionRepository predictionRepository,
        LeagueRepository leagueRepository
    ) {
        this.predictionRepository = predictionRepository;
        this.leagueRepository = leagueRepository;
    }

    /**
     * Returns global stats for a user across all their leagues.
     */
    public UserStatsView getGlobalStats(String userId) {
        // Total predictions placed by this user (all leagues)
        Long totalPredictions = em.createQuery(
                "SELECT COUNT(p) FROM Prediction p WHERE p.userId = :userId", Long.class)
            .setParameter("userId", userId)
            .getSingleResult();

        // Count of scored predictions with points > 0
        Long scoredWithPoints = em.createQuery(
                "SELECT COUNT(p) FROM Prediction p WHERE p.userId = :userId AND p.scoredAt IS NOT NULL AND p.pointsAwarded > 0", Long.class)
            .setParameter("userId", userId)
            .getSingleResult();

        // Total scored predictions (denominator for hit rate)
        Long totalScored = em.createQuery(
                "SELECT COUNT(p) FROM Prediction p WHERE p.userId = :userId AND p.scoredAt IS NOT NULL", Long.class)
            .setParameter("userId", userId)
            .getSingleResult();

        double hitRate = totalScored > 0 ? (double) scoredWithPoints / totalScored * 100.0 : 0.0;

        // Total points across all leagues
        Long totalPoints = em.createQuery(
                "SELECT COALESCE(SUM(p.pointsAwarded), 0) FROM Prediction p WHERE p.userId = :userId", Long.class)
            .setParameter("userId", userId)
            .getSingleResult();

        // Best position: find position in each league's leaderboard
        Integer bestPosition = computeBestPosition(userId);

        // Streak computation
        int[] streaks = computeStreaks(userId);

        return new UserStatsView(
            totalPredictions != null ? totalPredictions : 0,
            Math.round(hitRate * 10.0) / 10.0,
            totalPoints != null ? totalPoints : 0,
            bestPosition,
            streaks[0], // current
            streaks[1]  // longest
        );
    }

    /**
     * Returns per-league stats for a user.
     */
    public List<UserLeagueStatsView> getLeagueStats(String userId) {
        List<League> leagues = leagueRepository.findAllForUser(userId);
        List<UserLeagueStatsView> result = new ArrayList<>();

        for (League league : leagues) {
            String leagueId = league.id();

            // Points for this user in this league
            Long points = em.createQuery(
                    "SELECT COALESCE(SUM(p.pointsAwarded), 0) FROM Prediction p WHERE p.userId = :userId AND p.leagueId = :leagueId", Long.class)
                .setParameter("userId", userId)
                .setParameter("leagueId", leagueId)
                .getSingleResult();

            // Prediction count in this league
            Long predictions = em.createQuery(
                    "SELECT COUNT(p) FROM Prediction p WHERE p.userId = :userId AND p.leagueId = :leagueId", Long.class)
                .setParameter("userId", userId)
                .setParameter("leagueId", leagueId)
                .getSingleResult();

            // Hit rate for this league
            Long scoredWithPoints = em.createQuery(
                    "SELECT COUNT(p) FROM Prediction p WHERE p.userId = :userId AND p.leagueId = :leagueId AND p.scoredAt IS NOT NULL AND p.pointsAwarded > 0", Long.class)
                .setParameter("userId", userId)
                .setParameter("leagueId", leagueId)
                .getSingleResult();

            Long totalScored = em.createQuery(
                    "SELECT COUNT(p) FROM Prediction p WHERE p.userId = :userId AND p.leagueId = :leagueId AND p.scoredAt IS NOT NULL", Long.class)
                .setParameter("userId", userId)
                .setParameter("leagueId", leagueId)
                .getSingleResult();

            double hitRate = totalScored > 0 ? (double) scoredWithPoints / totalScored * 100.0 : 0.0;

            // Position from leaderboard
            int position = computePositionInLeague(userId, leagueId);

            // Points history by matchday (using match target_id to group by matchday not feasible
            // without the match table join — simplified to aggregate total)
            List<UserLeagueStatsView.MatchdayPoints> pointsHistory = computePointsHistory(userId, leagueId);

            result.add(new UserLeagueStatsView(
                leagueId,
                league.name(),
                points != null ? points : 0,
                position,
                predictions != null ? predictions : 0,
                Math.round(hitRate * 10.0) / 10.0,
                pointsHistory
            ));
        }

        return result;
    }

    private Integer computeBestPosition(String userId) {
        List<League> leagues = leagueRepository.findAllForUser(userId);
        Integer best = null;
        for (League league : leagues) {
            int pos = computePositionInLeague(userId, league.id());
            if (pos > 0 && (best == null || pos < best)) {
                best = pos;
            }
        }
        return best;
    }

    private int computePositionInLeague(String userId, String leagueId) {
        List<LeaderboardEntry> leaderboard = predictionRepository.leaderboard(leagueId);
        for (int i = 0; i < leaderboard.size(); i++) {
            if (userId.equals(leaderboard.get(i).userId)) {
                return i + 1;
            }
        }
        return 0;
    }

    /**
     * Computes [currentStreak, longestStreak] for a user across all leagues.
     */
    private int[] computeStreaks(String userId) {
        // Get all scored predictions for this user, ordered by scored_at
        @SuppressWarnings("unchecked")
        List<Object[]> scoredPredictions = em.createQuery(
                "SELECT p.pointsAwarded, p.scoredAt FROM Prediction p " +
                "WHERE p.userId = :userId AND p.scoredAt IS NOT NULL " +
                "ORDER BY p.scoredAt ASC")
            .setParameter("userId", userId)
            .getResultList();

        int currentStreak = 0;
        int longestStreak = 0;
        int tempStreak = 0;

        for (Object[] row : scoredPredictions) {
            int pts = (Integer) row[0];
            if (pts > 0) {
                tempStreak++;
                longestStreak = Math.max(longestStreak, tempStreak);
            } else {
                tempStreak = 0;
            }
        }
        currentStreak = tempStreak; // Last streak is the current one.

        return new int[]{currentStreak, longestStreak};
    }

    /**
     * Computes points per matchday for a user in a league. Uses the associated
     * match's matchday field via a native approach (join prediction.target_id = match.id).
     */
    private List<UserLeagueStatsView.MatchdayPoints> computePointsHistory(String userId, String leagueId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createQuery(
                "SELECT m.matchday, COALESCE(SUM(p.pointsAwarded), 0) " +
                "FROM Prediction p JOIN Match m ON p.targetId = m.id " +
                "WHERE p.userId = :userId AND p.leagueId = :leagueId AND p.scoredAt IS NOT NULL " +
                "AND p.type.value = 'match_exact' " +
                "GROUP BY m.matchday " +
                "ORDER BY m.matchday")
            .setParameter("userId", userId)
            .setParameter("leagueId", leagueId)
            .getResultList();

        List<UserLeagueStatsView.MatchdayPoints> history = new ArrayList<>();
        for (Object[] row : rows) {
            String matchday = (String) row[0];
            Long pts = (Long) row[1];
            history.add(new UserLeagueStatsView.MatchdayPoints(matchday, pts != null ? pts : 0));
        }
        return history;
    }
}
