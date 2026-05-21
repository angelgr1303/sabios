package app.sabios.payment.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link CheckoutSession}.
 *
 * <p>Implementation lives in {@code payment/infrastructure/} and extends the
 * shared {@code HibernateRepository} base.
 */
public interface CheckoutSessionRepository {

    CheckoutSession save(CheckoutSession session);

    CheckoutSession find(String id);

    Optional<CheckoutSession> findBy(String id);

    Optional<CheckoutSession> findByStripeSessionId(String stripeSessionId);

    List<CheckoutSession> findByLeague(String leagueId);
}
