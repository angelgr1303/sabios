package app.sabios.core.prediction.infrastructure.domain.model.reaction;

import app.sabios.core.prediction.domain.model.reaction.Reaction;
import app.sabios.core.prediction.domain.model.reaction.ReactionRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link ReactionRepository}.
 */
@Service
public class ReactionHibernateRepository
    extends HibernateRepository<Reaction>
    implements ReactionRepository {

    public ReactionHibernateRepository() {
        super(Reaction.class);
    }

    @Override
    public Optional<Reaction> findByPredictionAndUser(String predictionId, String userId) {
        return em.createQuery(
                "SELECT r FROM Reaction r WHERE r.predictionId = :predictionId AND r.userId = :userId",
                Reaction.class
            )
            .setParameter("predictionId", predictionId)
            .setParameter("userId", userId)
            .getResultStream()
            .findFirst();
    }

    @Override
    public List<Reaction> findByPrediction(String predictionId) {
        return em.createQuery(
                "SELECT r FROM Reaction r WHERE r.predictionId = :predictionId",
                Reaction.class
            )
            .setParameter("predictionId", predictionId)
            .getResultList();
    }

    @Override
    public List<Reaction> findByLeagueAndTarget(String leagueId, String targetId) {
        return em.createQuery(
                "SELECT r FROM Reaction r WHERE r.leagueId = :leagueId AND r.targetId = :targetId",
                Reaction.class
            )
            .setParameter("leagueId", leagueId)
            .setParameter("targetId", targetId)
            .getResultList();
    }
}
