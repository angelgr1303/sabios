package app.sabios.core.prediction.domain.model;

import app.sabios.core.prediction.application.query.LeaderboardEntry;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link Prediction}. The Hibernate impl lives
 * in {@code infrastructure/domain/model/prediction/}.
 */
public interface PredictionRepository {

    Prediction save(Prediction prediction);

    Prediction find(String id);

    Optional<Prediction> findBy(String id);

    Optional<Prediction> findByUserLeagueTypeTarget(String userId, String leagueId, String type, String targetId);

    List<Prediction> findByUserAndLeague(String userId, String leagueId);

    List<Prediction> findByLeagueAndType(String leagueId, String type);

    List<Prediction> findByLeagueAndUserAndType(String leagueId, String userId, String type);

    List<Prediction> findByType(String type);

    List<Prediction> findByMatchIdAcrossLeagues(String matchId);

    List<Prediction> findByLeague(String leagueId);

    List<LeaderboardEntry> leaderboard(String leagueId);
}
