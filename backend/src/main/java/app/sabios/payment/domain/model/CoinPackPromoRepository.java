package app.sabios.payment.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link CoinPackPromo}.
 *
 * <p>Implementation lives in {@code payment/infrastructure/} and extends the
 * shared {@code HibernateRepository} base. Keyed by pack id
 * ({@code small|medium|large}).
 */
public interface CoinPackPromoRepository {

    CoinPackPromo save(CoinPackPromo promo);

    /** All promo rows (active or not) — admin listing joins them onto the pack catalog. */
    List<CoinPackPromo> all();

    /** The promo row for a pack id, if one exists (active or not). */
    Optional<CoinPackPromo> findBy(String packId);
}
