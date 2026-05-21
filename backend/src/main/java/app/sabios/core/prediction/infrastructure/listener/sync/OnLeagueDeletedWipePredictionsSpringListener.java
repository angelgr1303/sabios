package app.sabios.core.prediction.infrastructure.listener.sync;

import app.sabios.core.league.domain.event.LeagueDeleted;
import app.sabios.shared.ddd.SpringEvent;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Wipes all {@code prediction} and {@code league_scoring_rule} rows belonging
 * to a league that has just been deleted. Runs in a fresh transaction
 * {@code AFTER_COMMIT} so the original delete is already persisted before we
 * clean up children, and any failure here does not roll back the league delete.
 */
@Component
public class OnLeagueDeletedWipePredictionsSpringListener {

    @PersistenceContext
    private EntityManager em;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<LeagueDeleted> event) {
        String leagueId = event.getDomainEvent().leagueId();
        if (leagueId == null) return;
        em.createQuery("DELETE FROM Prediction p WHERE p.leagueId = :lid")
            .setParameter("lid", leagueId)
            .executeUpdate();
        em.createQuery("DELETE FROM LeagueScoringRule r WHERE r.leagueId = :lid")
            .setParameter("lid", leagueId)
            .executeUpdate();
    }
}
