package app.sabios.payment.infrastructure;

import app.sabios.payment.domain.model.CheckoutSession;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link CheckoutSessionRepository}.
 */
@Service
public class CheckoutSessionHibernateRepository
        extends HibernateRepository<CheckoutSession>
        implements CheckoutSessionRepository {

    public CheckoutSessionHibernateRepository() {
        super(CheckoutSession.class);
    }

    @Override
    public Optional<CheckoutSession> findByStripeSessionId(String stripeSessionId) {
        List<CheckoutSession> results = em.createQuery(
                "SELECT cs FROM CheckoutSession cs WHERE cs.stripeSessionId = :sid",
                CheckoutSession.class
            )
            .setParameter("sid", stripeSessionId)
            .setMaxResults(1)
            .getResultList();
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    @Override
    public List<CheckoutSession> findByLeague(String leagueId) {
        return em.createQuery(
                "SELECT cs FROM CheckoutSession cs WHERE cs.leagueId = :leagueId ORDER BY cs.createdAt DESC",
                CheckoutSession.class
            )
            .setParameter("leagueId", leagueId)
            .getResultList();
    }
}
