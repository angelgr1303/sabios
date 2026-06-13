package app.sabios.core.powerup.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link PowerUpUsage}. The Hibernate impl lives in
 * {@code infrastructure/domain/model/}.
 */
public interface PowerUpUsageRepository {

    PowerUpUsage save(PowerUpUsage usage);

    PowerUpUsage find(String id);

    Optional<PowerUpUsage> findBy(String id);

    /**
     * The applied sabotage on a prediction, if any. Drives the
     * "cambiado por X" reveal chip. At most one is expected per prediction
     * (the handler does not allow re-sabotaging an already-sabotaged pick).
     */
    Optional<PowerUpUsage> findAppliedSabotage(String targetPredictionId);

    /**
     * True when {@code userId} holds an applied {@code shield} on
     * {@code targetPredictionId} — i.e. the prediction is protected.
     */
    boolean hasActiveShield(String userId, String targetPredictionId);

    /** All applied shields covering the given predictions (for reveal enrichment). */
    List<PowerUpUsage> findActiveShieldsForPredictions(List<String> targetPredictionIds);

    /** All applied sabotages on the given predictions (for reveal enrichment). */
    List<PowerUpUsage> findAppliedSabotagesForPredictions(List<String> targetPredictionIds);

    /**
     * Count applied/pending sabotages by an actor against predictions tied to a
     * set of match ids (one matchday). Drives the per-actor-per-matchday cap.
     */
    long countSabotageByActorForTargets(String actorUserId, String leagueId, List<String> targetPredictionIds);
}
