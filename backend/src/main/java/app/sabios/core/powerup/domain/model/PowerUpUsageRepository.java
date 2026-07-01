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

    /**
     * True when an APPLIED {@code double_or_nothing} exists on
     * {@code targetPredictionId}. Drives the C3 stake multiplier (×2 on a hit)
     * and the "already doubled" guard. Counts APPLIED only: a pending row whose
     * debit later fails must NOT inflate scoring.
     */
    boolean hasAppliedDoubleOrNothing(String targetPredictionId);

    /**
     * The applied {@code spy} usages of {@code actorUserId} over the given
     * predictions. Drives the per-actor pre-reveal unlock (C4): the buyer sees
     * the spied pick early; the rest of the league does not.
     */
    List<PowerUpUsage> findAppliedSpiesByActor(String actorUserId, List<String> predictionIds);

    /**
     * ALL applied power-up usages (any type) that {@code actorUserId} holds over
     * the given target predictions. Read model for hydrating the client's UI: lets
     * the app tell that the current user already spent a self-targeted power-up
     * (double_or_nothing / shield / repick / paid_place …) on their own pick, so it
     * hides the "buy" button and avoids an "already purchased" re-buy. APPLIED only,
     * mirroring the activation guards ({@link #hasAppliedDoubleOrNothing},
     * {@link #hasActiveShield}).
     */
    List<PowerUpUsage> findAppliedByActorForPredictions(String actorUserId, List<String> targetPredictionIds);

    /**
     * True when {@code actorUserId} already holds an applied/pending {@code spy}
     * on {@code targetPredictionId} — so the actor isn't charged twice. Counts
     * pending too (the debit happens AFTER_COMMIT, the slot is already consumed).
     */
    boolean hasSpyByActor(String actorUserId, String targetPredictionId);
}
