package app.sabios.core.powerup.infrastructure.domain.model;

import app.sabios.core.powerup.domain.model.PowerUpStatus;
import app.sabios.core.powerup.domain.model.PowerUpType;
import app.sabios.core.powerup.domain.model.PowerUpUsage;
import app.sabios.core.powerup.domain.model.PowerUpUsageRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link PowerUpUsageRepository}.
 */
@Service
public class PowerUpUsageHibernateRepository
    extends HibernateRepository<PowerUpUsage>
    implements PowerUpUsageRepository {

    public PowerUpUsageHibernateRepository() {
        super(PowerUpUsage.class);
    }

    @Override
    public Optional<PowerUpUsage> findAppliedSabotage(String targetPredictionId) {
        return em.createQuery(
                "SELECT u FROM PowerUpUsage u " +
                "WHERE u.targetPredictionId = :pid " +
                "  AND u.type.value = :type " +
                "  AND u.status.value = :status " +
                "ORDER BY u.appliedAt DESC",
                PowerUpUsage.class
            )
            .setParameter("pid", targetPredictionId)
            .setParameter("type", PowerUpType.SABOTAGE)
            .setParameter("status", PowerUpStatus.APPLIED)
            .getResultStream()
            .findFirst();
    }

    @Override
    public boolean hasActiveShield(String userId, String targetPredictionId) {
        // PENDING también cuenta (como en el cap de sabotajes): el débito llega
        // AFTER_COMMIT, y en esa ventana (a) un sabotaje no debe atravesar un
        // escudo recién comprado y (b) una segunda compra concurrente no debe
        // pasar la guarda "ya activo" y cobrar dos veces.
        Long n = em.createQuery(
                "SELECT COUNT(u) FROM PowerUpUsage u " +
                "WHERE u.targetPredictionId = :pid " +
                "  AND u.actorUserId = :uid " +
                "  AND u.type.value = :type " +
                "  AND u.status.value IN (:pending, :applied)",
                Long.class
            )
            .setParameter("pid", targetPredictionId)
            .setParameter("uid", userId)
            .setParameter("type", PowerUpType.SHIELD)
            .setParameter("pending", PowerUpStatus.PENDING)
            .setParameter("applied", PowerUpStatus.APPLIED)
            .getSingleResult();
        return n != null && n > 0;
    }

    @Override
    public List<PowerUpUsage> findActiveShieldsForPredictions(List<String> targetPredictionIds) {
        if (targetPredictionIds == null || targetPredictionIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery(
                "SELECT u FROM PowerUpUsage u " +
                "WHERE u.targetPredictionId IN :pids " +
                "  AND u.type.value = :type " +
                "  AND u.status.value = :status",
                PowerUpUsage.class
            )
            .setParameter("pids", targetPredictionIds)
            .setParameter("type", PowerUpType.SHIELD)
            .setParameter("status", PowerUpStatus.APPLIED)
            .getResultList();
    }

    @Override
    public List<PowerUpUsage> findAppliedSabotagesForPredictions(List<String> targetPredictionIds) {
        if (targetPredictionIds == null || targetPredictionIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery(
                "SELECT u FROM PowerUpUsage u " +
                "WHERE u.targetPredictionId IN :pids " +
                "  AND u.type.value = :type " +
                "  AND u.status.value = :status",
                PowerUpUsage.class
            )
            .setParameter("pids", targetPredictionIds)
            .setParameter("type", PowerUpType.SABOTAGE)
            .setParameter("status", PowerUpStatus.APPLIED)
            .getResultList();
    }

    @Override
    public long countSabotageByActorForTargets(String actorUserId, String leagueId, List<String> targetPredictionIds) {
        if (targetPredictionIds == null || targetPredictionIds.isEmpty()) {
            return 0L;
        }
        // Count anything not failed/blocked — a pending row already consumed the
        // slot (the debit happens AFTER_COMMIT), so it must count toward the cap.
        Long n = em.createQuery(
                "SELECT COUNT(u) FROM PowerUpUsage u " +
                "WHERE u.actorUserId = :actor " +
                "  AND u.leagueId = :league " +
                "  AND u.type.value = :type " +
                "  AND u.targetPredictionId IN :pids " +
                "  AND u.status.value IN (:pending, :applied)",
                Long.class
            )
            .setParameter("actor", actorUserId)
            .setParameter("league", leagueId)
            .setParameter("type", PowerUpType.SABOTAGE)
            .setParameter("pids", targetPredictionIds)
            .setParameter("pending", PowerUpStatus.PENDING)
            .setParameter("applied", PowerUpStatus.APPLIED)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public boolean hasAppliedDoubleOrNothing(String targetPredictionId) {
        // PENDING también cuenta: dos peticiones concurrentes no deben pasar
        // ambas la guarda "ya activo" y provocar un doble cobro.
        Long n = em.createQuery(
                "SELECT COUNT(u) FROM PowerUpUsage u " +
                "WHERE u.targetPredictionId = :pid " +
                "  AND u.type.value = :type " +
                "  AND u.status.value IN (:pending, :applied)",
                Long.class
            )
            .setParameter("pid", targetPredictionId)
            .setParameter("type", PowerUpType.DOUBLE_OR_NOTHING)
            .setParameter("pending", PowerUpStatus.PENDING)
            .setParameter("applied", PowerUpStatus.APPLIED)
            .getSingleResult();
        return n != null && n > 0;
    }

    @Override
    public List<PowerUpUsage> findAppliedSpiesByActor(String actorUserId, List<String> predictionIds) {
        if (predictionIds == null || predictionIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery(
                "SELECT u FROM PowerUpUsage u " +
                "WHERE u.actorUserId = :actor " +
                "  AND u.targetPredictionId IN :pids " +
                "  AND u.type.value = :type " +
                "  AND u.status.value = :status",
                PowerUpUsage.class
            )
            .setParameter("actor", actorUserId)
            .setParameter("pids", predictionIds)
            .setParameter("type", PowerUpType.SPY)
            .setParameter("status", PowerUpStatus.APPLIED)
            .getResultList();
    }

    @Override
    public List<PowerUpUsage> findAppliedByActorForPredictions(String actorUserId, List<String> targetPredictionIds) {
        if (targetPredictionIds == null || targetPredictionIds.isEmpty()) {
            return List.of();
        }
        return em.createQuery(
                "SELECT u FROM PowerUpUsage u " +
                "WHERE u.actorUserId = :actor " +
                "  AND u.targetPredictionId IN :pids " +
                "  AND u.status.value = :status",
                PowerUpUsage.class
            )
            .setParameter("actor", actorUserId)
            .setParameter("pids", targetPredictionIds)
            .setParameter("status", PowerUpStatus.APPLIED)
            .getResultList();
    }

    @Override
    public boolean hasSpyByActor(String actorUserId, String targetPredictionId) {
        // Count pending+applied: a pending row already consumed the slot (the
        // debit happens AFTER_COMMIT), so it blocks a duplicate charge.
        Long n = em.createQuery(
                "SELECT COUNT(u) FROM PowerUpUsage u " +
                "WHERE u.actorUserId = :actor " +
                "  AND u.targetPredictionId = :pid " +
                "  AND u.type.value = :type " +
                "  AND u.status.value IN (:pending, :applied)",
                Long.class
            )
            .setParameter("actor", actorUserId)
            .setParameter("pid", targetPredictionId)
            .setParameter("type", PowerUpType.SPY)
            .setParameter("pending", PowerUpStatus.PENDING)
            .setParameter("applied", PowerUpStatus.APPLIED)
            .getSingleResult();
        return n != null && n > 0;
    }
}
