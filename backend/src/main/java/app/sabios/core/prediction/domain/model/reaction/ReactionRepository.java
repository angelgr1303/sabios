package app.sabios.core.prediction.domain.model.reaction;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link Reaction}.
 */
public interface ReactionRepository {

    Reaction save(Reaction reaction);

    void remove(Reaction reaction);

    Optional<Reaction> findBy(String id);

    Optional<Reaction> findByPredictionAndUser(String predictionId, String userId);

    List<Reaction> findByPrediction(String predictionId);

    List<Reaction> findByLeagueAndTarget(String leagueId, String targetId);
}
