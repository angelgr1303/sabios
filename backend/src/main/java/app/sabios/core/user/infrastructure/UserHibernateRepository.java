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
    public Optional<User> findByAppleId(String appleId) {
        if (appleId == null || appleId.isBlank()) {
            return Optional.empty();
        }
        return em.createQuery("SELECT u FROM User u WHERE u.appleId = :appleId", User.class)
            .setParameter("appleId", appleId)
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
    public long countActive() {
        Long n = em.createQuery("SELECT COUNT(u) FROM User u WHERE u.email NOT LIKE '%@sabios.deleted'", Long.class).getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countAnonymized() {
        Long n = em.createQuery("SELECT COUNT(u) FROM User u WHERE u.email LIKE '%@sabios.deleted'", Long.class).getSingleResult();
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
    public List<User> search(String q, int page, int size, boolean includeAnonymized) {
        StringBuilder hql = new StringBuilder("SELECT u FROM User u");
        List<String> where = new java.util.ArrayList<>();
        if (!isBlankQ(q)) {
            where.add("(LOWER(u.email) LIKE :q OR LOWER(u.displayName) LIKE :q)");
        }
        if (!includeAnonymized) {
            where.add("u.email NOT LIKE :anonSuffix");
        }
        if (!where.isEmpty()) {
            hql.append(" WHERE ").append(String.join(" AND ", where));
        }
        hql.append(" ORDER BY u.createdAt DESC");

        var query = em.createQuery(hql.toString(), User.class);
        if (!isBlankQ(q)) {
            query.setParameter("q", "%" + q.toLowerCase() + "%");
        }
        if (!includeAnonymized) {
            query.setParameter("anonSuffix", ANONYMIZED_EMAIL_SUFFIX);
        }
        return query
            .setFirstResult(Math.max(0, page) * Math.max(1, size))
            .setMaxResults(Math.max(1, size))
            .getResultList();
    }

    @Override
    public long countSearch(String q, boolean includeAnonymized) {
        StringBuilder hql = new StringBuilder("SELECT COUNT(u) FROM User u");
        List<String> where = new java.util.ArrayList<>();
        if (!isBlankQ(q)) {
            where.add("(LOWER(u.email) LIKE :q OR LOWER(u.displayName) LIKE :q)");
        }
        if (!includeAnonymized) {
            where.add("u.email NOT LIKE :anonSuffix");
        }
        if (!where.isEmpty()) {
            hql.append(" WHERE ").append(String.join(" AND ", where));
        }

        var query = em.createQuery(hql.toString(), Long.class);
        if (!isBlankQ(q)) {
            query.setParameter("q", "%" + q.toLowerCase() + "%");
        }
        if (!includeAnonymized) {
            query.setParameter("anonSuffix", ANONYMIZED_EMAIL_SUFFIX);
        }
        Long n = query.getSingleResult();
        return n == null ? 0L : n;
    }

    /**
     * SQL LIKE pattern for {@code User#anonymize()} tombstone emails
     * ({@code deleted-<id>@sabios.deleted}). Kept as a {@code %@...} suffix
     * match so a future change to the prefix doesn't silently break the filter.
     */
    private static final String ANONYMIZED_EMAIL_SUFFIX = "%@sabios.deleted";

    private static boolean isBlankQ(String q) {
        return q == null || q.isBlank();
    }
}
