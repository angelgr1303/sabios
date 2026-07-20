package app.sabios.payment.domain.model;

import java.util.Optional;

public interface IapTierPurchaseRepository {

    IapTierPurchase save(IapTierPurchase purchase);

    IapTierPurchase find(String id);

    Optional<IapTierPurchase> findBy(String id);

    /** Idempotency check: has this store transaction already been processed? */
    boolean existsByTransactionId(String transactionId);
}
