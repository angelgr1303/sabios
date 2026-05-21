package app.sabios.core.domain.model.example;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository interface for {@link Example}.
 *
 * The implementation lives in {@code infrastructure/domain/model/} and extends
 * {@code HibernateRepository}. Domain and application code depend only on this
 * interface — never on the Hibernate implementation.
 */
public interface ExampleRepository {

    Example save(Example example);

    Example find(String id);

    Optional<Example> findBy(String id);

    List<Example> all();
}
