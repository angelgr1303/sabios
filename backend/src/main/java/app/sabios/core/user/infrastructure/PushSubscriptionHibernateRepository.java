package app.sabios.core.user.infrastructure;

import app.sabios.core.user.domain.model.PushSubscription;
import app.sabios.core.user.domain.model.PushSubscriptionRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class PushSubscriptionHibernateRepository
        extends HibernateRepository<PushSubscription>
        implements PushSubscriptionRepository {

    public PushSubscriptionHibernateRepository() {
        super(PushSubscription.class);
    }

    @Override
    public Optional<PushSubscription> findByUserAndEndpoint(String userId, String endpoint) {
        if (userId == null || endpoint == null) return Optional.empty();
        return em.createQuery(
                "SELECT s FROM PushSubscription s WHERE s.userId = :uid AND s.endpoint = :ep",
                PushSubscription.class)
            .setParameter("uid", userId)
            .setParameter("ep", endpoint)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Override
    public List<PushSubscription> findByUser(String userId) {
        if (userId == null) return List.of();
        return em.createQuery(
                "SELECT s FROM PushSubscription s WHERE s.userId = :uid",
                PushSubscription.class)
            .setParameter("uid", userId)
            .getResultList();
    }

    @Override
    @Transactional
    public void deleteByUserAndEndpoint(String userId, String endpoint) {
        if (userId == null || endpoint == null) return;
        em.createQuery("DELETE FROM PushSubscription s WHERE s.userId = :uid AND s.endpoint = :ep")
            .setParameter("uid", userId)
            .setParameter("ep", endpoint)
            .executeUpdate();
    }

    @Override
    @Transactional
    public void deleteByEndpoint(String endpoint) {
        if (endpoint == null) return;
        em.createQuery("DELETE FROM PushSubscription s WHERE s.endpoint = :ep")
            .setParameter("ep", endpoint)
            .executeUpdate();
    }

    @Override
    public List<PushSubscription> findAll() {
        return em.createQuery("SELECT s FROM PushSubscription s", PushSubscription.class)
            .getResultList();
    }
}
