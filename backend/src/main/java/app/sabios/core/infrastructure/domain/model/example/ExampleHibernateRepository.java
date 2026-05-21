package app.sabios.core.infrastructure.domain.model.example;

import app.sabios.core.application.query.example.ExampleView;
import app.sabios.core.domain.model.example.Example;
import app.sabios.core.domain.model.example.ExampleRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Hibernate implementation of {@link ExampleRepository}.
 *
 * Uses {@code @Service} (not {@code @Repository}) for consistency with the
 * CommandHandler / domain-service layering.
 *
 * Query methods that return {@link ExampleView} use HQL projection via
 * {@code SELECT new ...ExampleView(e)} so the read model never leaks JPA
 * attachments.
 */
@Service
public class ExampleHibernateRepository extends HibernateRepository<Example> implements ExampleRepository {

    public ExampleHibernateRepository() {
        super(Example.class);
    }

    public List<ExampleView> allAsView() {
        return hql(
            "SELECT new app.sabios.core.application.query.example.ExampleView(e) FROM Example e ORDER BY e.createdAt DESC",
            ExampleView.class
        );
    }
}
