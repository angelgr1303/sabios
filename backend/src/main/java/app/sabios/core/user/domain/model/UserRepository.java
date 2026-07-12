package app.sabios.core.user.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository interface for {@link User}.
 *
 * The implementation lives under {@code infrastructure/} and extends
 * {@code HibernateRepository<User>}. Application code (handlers, controllers)
 * depends on this interface only.
 */
public interface UserRepository {

    User save(User user);

    User find(String id);

    Optional<User> findBy(String id);

    Optional<User> findByEmail(String email);

    /** Lookup by the Apple `sub` claim (Sign in with Apple). */
    Optional<User> findByAppleId(String appleId);

    boolean existsByEmail(String email);

    List<User> all();

    /**
     * Total user count (admin stats).
     */
    long count();

    /** Active users (excluding anonymized @sabios.deleted accounts). */
    long countActive();

    /** Anonymized/deleted users. */
    long countAnonymized();

    /**
     * Count of users with {@code emailVerified = true} (admin stats).
     */
    long countVerified();

    /**
     * Users registered in the last {@code days} days (admin stats, e.g. 7).
     */
    long countCreatedSince(java.time.LocalDateTime since);

    /**
     * Paginated search by case-insensitive email or displayName substring.
     * Pass {@code q = null} or empty for "all users". Sorted by {@code createdAt} DESC.
     *
     * <p>When {@code includeAnonymized = false} (the admin default) users that
     * went through the RGPD anonymize flow — i.e. their email now matches
     * {@code %@sabios.deleted} — are filtered out so the admin UI doesn't drown
     * in tombstone rows.</p>
     */
    List<User> search(String q, int page, int size, boolean includeAnonymized);

    /**
     * Counts the results of {@link #search(String, int, int, boolean)} (for pagination).
     */
    long countSearch(String q, boolean includeAnonymized);
}
