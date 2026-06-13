package app.sabios.payment.infrastructure;

import app.sabios.payment.domain.model.CoinPackPromo;
import app.sabios.payment.domain.model.CoinPackPromoRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link CoinPackPromoRepository}.
 */
@Service
public class CoinPackPromoHibernateRepository
        extends HibernateRepository<CoinPackPromo>
        implements CoinPackPromoRepository {

    public CoinPackPromoHibernateRepository() {
        super(CoinPackPromo.class);
    }

    @Override
    public List<CoinPackPromo> all() {
        return em.createQuery("SELECT p FROM CoinPackPromo p", CoinPackPromo.class).getResultList();
    }

    @Override
    public Optional<CoinPackPromo> findBy(String packId) {
        return Optional.ofNullable(em.find(CoinPackPromo.class, packId));
    }
}
