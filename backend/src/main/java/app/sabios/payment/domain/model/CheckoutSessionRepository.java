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

    /** Total checkout count (admin stats). */
    long count();

    /** Count by status ({@code pending}, {@code completed}, {@code expired}, {@code failed}). */
    long countByStatus(String status);

    /**
     * Count of completed checkouts created since {@code since} — feeds the
     * "last 7 days paid conversions" KPI.
     */
    long countCompletedSince(java.time.LocalDateTime since);

    /**
     * Paginated admin list of checkout sessions, optionally filtered by
     * status. Returns the raw entities; the controller projects them.
     */
    List<CheckoutSession> findPage(String status, int page, int size);

    /** Counterpart to {@link #findPage(String, int, int)} for pagination. */
    long countPage(String status);

    /** Revenue in CENTS from completed Stripe checkouts: SUM of (PRO count × proPriceCents + PLAT count × platPriceCents). */
    long sumRevenueFromCompleted(int proPriceCents, int platPriceCents);
}
