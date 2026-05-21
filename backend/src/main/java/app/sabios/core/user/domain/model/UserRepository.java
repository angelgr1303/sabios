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

    boolean existsByEmail(String email);

    List<User> all();
}
