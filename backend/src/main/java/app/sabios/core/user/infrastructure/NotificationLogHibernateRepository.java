package app.sabios.core.user.infrastructure;

import app.sabios.core.user.domain.model.NotificationLog;
import app.sabios.core.user.domain.model.NotificationLogRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Service;

@Service
public class NotificationLogHibernateRepository implements NotificationLogRepository {

    @PersistenceContext
    private EntityManager em;

    @Override
    public boolean exists(String userId, String kind, String keyId) {
        if (userId == null || kind == null || keyId == null) return false;
        Long count = em.createQuery(
                "SELECT COUNT(n) FROM NotificationLog n " +
                "WHERE n.userId = :uid AND n.kind = :k AND n.keyId = :key",
                Long.class)
            .setParameter("uid", userId)
            .setParameter("k", kind)
            .setParameter("key", keyId)
            .getSingleResult();
        return count != null && count > 0;
    }

    @Override
    public NotificationLog save(NotificationLog log) {
        em.persist(log);
        return log;
    }
}
