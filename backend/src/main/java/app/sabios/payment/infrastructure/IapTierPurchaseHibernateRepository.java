package app.sabios.payment.infrastructure;

import app.sabios.payment.domain.model.IapTierPurchase;
import app.sabios.payment.domain.model.IapTierPurchaseRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

/**
 * Hibernate implementation of {@link IapTierPurchaseRepository}.
 */
@Service
public class IapTierPurchaseHibernateRepository
        extends HibernateRepository<IapTierPurchase>
        implements IapTierPurchaseRepository {

    public IapTierPurchaseHibernateRepository() {
        super(IapTierPurchase.class);
    }

    @Override
    public boolean existsByTransactionId(String transactionId) {
        Long n = em.createQuery(
                "SELECT COUNT(p) FROM IapTierPurchase p WHERE p.transactionId = :tx",
                Long.class
            )
            .setParameter("tx", transactionId)
            .getSingleResult();
        return n != null && n > 0;
    }
}
