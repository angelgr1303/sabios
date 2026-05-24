package app.sabios.core.user.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link PushSubscription}.
 */
public interface PushSubscriptionRepository {

    PushSubscription save(PushSubscription subscription);

    Optional<PushSubscription> findByUserAndEndpoint(String userId, String endpoint);

    List<PushSubscription> findByUser(String userId);

    void deleteByUserAndEndpoint(String userId, String endpoint);

    void deleteByEndpoint(String endpoint);

    /**
     * Returns all active push subscriptions. Used for admin broadcast.
     */
    List<PushSubscription> findAll();
}
