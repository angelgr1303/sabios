package app.sabios.core.user.infrastructure;

import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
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

    @Override
    public long count() {
        Long n = em.createQuery("SELECT COUNT(u) FROM User u", Long.class).getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countVerified() {
        Long n = em.createQuery("SELECT COUNT(u) FROM User u WHERE u.emailVerified = true", Long.class)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countCreatedSince(LocalDateTime since) {
        Long n = em.createQuery("SELECT COUNT(u) FROM User u WHERE u.createdAt >= :since", Long.class)
            .setParameter("since", since)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public List<User> search(String q, int page, int size) {
        String hql = "SELECT u FROM User u "
            + (isBlankQ(q) ? "" : "WHERE LOWER(u.email) LIKE :q OR LOWER(u.displayName) LIKE :q ")
            + "ORDER BY u.createdAt DESC";
        var query = em.createQuery(hql, User.class);
        if (!isBlankQ(q)) {
            query.setParameter("q", "%" + q.toLowerCase() + "%");
        }
        return query
            .setFirstResult(Math.max(0, page) * Math.max(1, size))
            .setMaxResults(Math.max(1, size))
            .getResultList();
    }

    @Override
    public long countSearch(String q) {
        String hql = "SELECT COUNT(u) FROM User u "
            + (isBlankQ(q) ? "" : "WHERE LOWER(u.email) LIKE :q OR LOWER(u.displayName) LIKE :q");
        var query = em.createQuery(hql, Long.class);
        if (!isBlankQ(q)) {
            query.setParameter("q", "%" + q.toLowerCase() + "%");
        }
        Long n = query.getSingleResult();
        return n == null ? 0L : n;
    }

    private static boolean isBlankQ(String q) {
        return q == null || q.isBlank();
    }
}
