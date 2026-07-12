package app.sabios.core.prediction.domain.model;

import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.application.query.MatchPredictionView;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link Prediction}. The Hibernate impl lives
 * in {@code infrastructure/domain/model/prediction/}.
 */
public interface PredictionRepository {

    Prediction save(Prediction prediction);

    /** Remove a prediction (used to reconcile stale knockout-draw add-ons). */
    void remove(Prediction prediction);

    Prediction find(String id);

    Optional<Prediction> findBy(String id);

    Optional<Prediction> findByUserLeagueTypeTarget(String userId, String leagueId, String type, String targetId);

    List<Prediction> findByUserAndLeague(String userId, String leagueId);

    List<Prediction> findByLeagueAndType(String leagueId, String type);

    /**
     * All predictions in a league whose type is one of {@code types}. Used by
     * the reopen unlock/relock handlers to operate on a whole scope at once.
     * An empty {@code types} yields an empty list.
     */
    List<Prediction> findByLeagueAndTypes(String leagueId, Collection<String> types);

    List<Prediction> findByLeagueAndUserAndType(String leagueId, String userId, String type);

    List<Prediction> findByType(String type);

    /**
     * All predictions of {@code type} with the given {@code targetId} across the
     * given leagues. {@code targetId} null is matched with {@code IS NULL}
     * semantics. Powers the admin season-prediction resolution, which scores one
     * {@code (type, targetId)} slot across every league of a competition.
     * An empty {@code leagueIds} yields an empty list.
     */
    List<Prediction> findByLeaguesAndTypeAndTarget(Collection<String> leagueIds, String type, String targetId);

    /**
     * Distinct user ids who placed at least one prediction whose {@code targetId}
     * is in {@code matchIds} within {@code leagueId}. Used by the wallet BC to
     * award the prediction streak for "predicted this matchday". An empty
     * {@code matchIds} yields an empty list.
     */
    List<String> findUserIdsWhoPredictedInLeagueForTargets(String leagueId, Collection<String> matchIds);

    /**
     * Per-user summed {@code pointsAwarded} for the predictions in {@code leagueId}
     * whose {@code targetId} is in {@code matchIds} (a matchday's matches). Each
     * row is {@code [userId(String), points(Long)]}, ordered by points desc then
     * userId asc for a stable tie order. Empty {@code matchIds} yields an empty
     * list. Powers the per-matchday leaderboard (C2).
     */
    List<Object[]> matchdayPointsByUser(String leagueId, Collection<String> matchIds);

    List<Prediction> findByMatchIdAcrossLeagues(String matchId);

    List<Prediction> findByLeague(String leagueId);

    List<LeaderboardEntry> leaderboard(String leagueId);

    /**
     * All {@code match_exact} predictions for a given match in a given league,
     * joined with each predictor's displayName + homeGoals/awayGoals decoded
     * from the payload, ready for the "Quién acertó" view.
     */
    List<MatchPredictionView> findMatchExactByLeagueAndMatch(String leagueId, String matchId);

    /**
     * All PLATINUM per-match predictions ({@code match_cards}, {@code match_mvp},
     * {@code match_scorer}) for a given match in a given league. Powers the
     * post-kickoff reveal of the league's card/MVP/goalscorer picks.
     */
    List<Prediction> findMatchLevelPlatinumByLeagueAndMatch(String leagueId, String matchId);

    /** Total prediction count (admin stats). */
    long count();

    /** Count by user (used to enrich the admin Usuarios table). */
    long countByUser(String userId);
}
