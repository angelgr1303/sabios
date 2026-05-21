package app.sabios.core.user.infrastructure;

import app.sabios.core.user.domain.model.DeviceToken;
import app.sabios.core.user.domain.model.DeviceTokenRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class DeviceTokenHibernateRepository
        extends HibernateRepository<DeviceToken>
        implements DeviceTokenRepository {

    public DeviceTokenHibernateRepository() {
        super(DeviceToken.class);
    }

    @Override
    public Optional<DeviceToken> findByUserAndToken(String userId, String token) {
        if (userId == null || token == null) return Optional.empty();
        return em.createQuery(
                "SELECT d FROM DeviceToken d WHERE d.userId = :uid AND d.token = :tok",
                DeviceToken.class)
            .setParameter("uid", userId)
            .setParameter("tok", token)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Override
    public List<DeviceToken> findByUser(String userId) {
        if (userId == null) return List.of();
        return em.createQuery(
                "SELECT d FROM DeviceToken d WHERE d.userId = :uid",
                DeviceToken.class)
            .setParameter("uid", userId)
            .getResultList();
    }

    @Override
    @Transactional
    public void deleteByUserAndToken(String userId, String token) {
        if (userId == null || token == null) return;
        em.createQuery("DELETE FROM DeviceToken d WHERE d.userId = :uid AND d.token = :tok")
            .setParameter("uid", userId)
            .setParameter("tok", token)
            .executeUpdate();
    }

    @Override
    @Transactional
    public void deleteByUser(String userId) {
        if (userId == null) return;
        em.createQuery("DELETE FROM DeviceToken d WHERE d.userId = :uid")
            .setParameter("uid", userId)
            .executeUpdate();
    }

    @Override
    @Transactional
    public void deleteByToken(String token) {
        if (token == null) return;
        em.createQuery("DELETE FROM DeviceToken d WHERE d.token = :tok")
            .setParameter("tok", token)
            .executeUpdate();
    }
}
