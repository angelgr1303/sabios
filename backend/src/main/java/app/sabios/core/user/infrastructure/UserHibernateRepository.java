package app.sabios.core.user.infrastructure;

import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.Optional;

/**
 * Hibernate implementation of {@link UserRepository}.
 *
 * <p>Email lookups always normalise via {@link User#normalizeEmail(String)} so callers
 * don't have to remember to lowercase before querying.
 */
@Service
public class UserHibernateRepository extends HibernateRepository<User> implements UserRepository {

    public UserHibernateRepository() {
        super(User.class);
    }

    @Override
    public Optional<User> findByEmail(String email) {
        String normalized = User.normalizeEmail(email);
        if (normalized == null || normalized.isBlank()) {
            return Optional.empty();
        }
        return em.createQuery("SELECT u FROM User u WHERE u.email = :email", User.class)
            .setParameter("email", normalized)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Override
    public boolean existsByEmail(String email) {
        String normalized = User.normalizeEmail(email);
        if (normalized == null || normalized.isBlank()) {
            return false;
        }
        Long count = em.createQuery("SELECT COUNT(u) FROM User u WHERE u.email = :email", Long.class)
            .setParameter("email", normalized)
            .getSingleResult();
        return count != null && count > 0;
    }
}
