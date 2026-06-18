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
