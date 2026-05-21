package app.sabios.payment.infrastructure.listener.sync;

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
 * Wipes any {@code checkout_session} rows belonging to a league that has just
 * been deleted. Runs in a fresh transaction {@code AFTER_COMMIT}.
 */
@Component
public class OnLeagueDeletedWipeCheckoutSpringListener {

    @PersistenceContext
    private EntityManager em;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<LeagueDeleted> event) {
        String leagueId = event.getDomainEvent().leagueId();
        if (leagueId == null) return;
        em.createQuery("DELETE FROM CheckoutSession cs WHERE cs.leagueId = :lid")
            .setParameter("lid", leagueId)
            .executeUpdate();
    }
}
