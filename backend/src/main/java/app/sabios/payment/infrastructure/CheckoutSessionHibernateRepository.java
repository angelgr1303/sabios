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

    @Override
    public long count() {
        Long n = em.createQuery("SELECT COUNT(cs) FROM CheckoutSession cs", Long.class).getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countByStatus(String status) {
        Long n = em.createQuery(
                "SELECT COUNT(cs) FROM CheckoutSession cs WHERE cs.status.value = :status",
                Long.class)
            .setParameter("status", status)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countCompletedSince(java.time.LocalDateTime since) {
        Long n = em.createQuery(
                "SELECT COUNT(cs) FROM CheckoutSession cs "
                    + "WHERE cs.status.value = 'completed' AND cs.completedAt >= :since",
                Long.class)
            .setParameter("since", since)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public List<CheckoutSession> findPage(String status, int page, int size) {
        StringBuilder hql = new StringBuilder("SELECT cs FROM CheckoutSession cs ");
        if (status != null && !status.isBlank()) {
            hql.append("WHERE cs.status.value = :status ");
        }
        hql.append("ORDER BY cs.createdAt DESC");
        var query = em.createQuery(hql.toString(), CheckoutSession.class);
        if (status != null && !status.isBlank()) {
            query.setParameter("status", status);
        }
        return query
            .setFirstResult(Math.max(0, page) * Math.max(1, size))
            .setMaxResults(Math.max(1, size))
            .getResultList();
    }

    @Override
    public long countPage(String status) {
        StringBuilder hql = new StringBuilder("SELECT COUNT(cs) FROM CheckoutSession cs ");
        if (status != null && !status.isBlank()) {
            hql.append("WHERE cs.status.value = :status");
        }
        var query = em.createQuery(hql.toString(), Long.class);
        if (status != null && !status.isBlank()) {
            query.setParameter("status", status);
        }
        Long n = query.getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long sumRevenueFromCompleted(int proPriceCents, int platPriceCents) {
        // Join checkout_session with league to determine tier, then multiply by price (in cents).
        // Only counts COMPLETED checkouts (real Stripe payments), not admin tier flips.
        String hql =
            "SELECT COALESCE(SUM(CASE WHEN l.tier.value = 'pro' THEN :proPrice " +
            "WHEN l.tier.value = 'platinum' THEN :platPrice ELSE 0 END), 0) " +
            "FROM CheckoutSession cs " +
            "JOIN app.sabios.core.league.domain.model.League l ON l.id = cs.leagueId " +
            "WHERE cs.status.value = 'completed'";
        Long n = em.createQuery(hql, Long.class)
            .setParameter("proPrice", (long) proPriceCents)
            .setParameter("platPrice", (long) platPriceCents)
            .getSingleResult();
        return n == null ? 0L : n;
    }
}
