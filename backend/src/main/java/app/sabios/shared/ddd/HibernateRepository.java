package app.sabios.shared.ddd;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;

import java.util.List;
import java.util.Optional;

/**
 * Base repository backed by a JPA {@link EntityManager}.
 *
 * Concrete subclasses should be annotated {@code @Service} (not {@code @Repository})
 * and implement the domain {@code XRepository} interface. Example:
 *
 * <pre>{@code
 * @Service
 * public class ExampleHibernateRepository
 *         extends HibernateRepository<Example>
 *         implements ExampleRepository {
 *
 *     public ExampleHibernateRepository() {
 *         super(Example.class);
 *     }
 * }
 * }</pre>
 *
 * Write operations are handled by the generic base. Read queries that project
 * into view models should use HQL like:
 *
 * <pre>{@code
 * SELECT new app.sabios.core.application.query.example.ExampleView(e)
 * FROM Example e
 * WHERE ...
 * }</pre>
 *
 * @param <T> the aggregate type
 */
public abstract class HibernateRepository<T> {

    @PersistenceContext
    protected EntityManager em;

    private final Class<T> entityType;

    protected HibernateRepository(Class<T> entityType) {
        this.entityType = entityType;
    }

    public T save(T entity) {
        if (em.contains(entity)) {
            em.flush();
            return entity;
        }
        em.persist(entity);
        return entity;
    }

    public T merge(T entity) {
        return em.merge(entity);
    }

    public void remove(T entity) {
        em.remove(em.contains(entity) ? entity : em.merge(entity));
    }

    public T find(String id) {
        T entity = em.find(entityType, id);
        if (entity == null) {
            throw new EntityNotFoundException(entityType.getSimpleName(), id);
        }
        return entity;
    }

    public Optional<T> findBy(String id) {
        return Optional.ofNullable(em.find(entityType, id));
    }

    public List<T> all() {
        TypedQuery<T> query = em.createQuery("SELECT e FROM " + entityType.getSimpleName() + " e", entityType);
        return query.getResultList();
    }

    protected <R> List<R> hql(String hql, Class<R> resultType) {
        return em.createQuery(hql, resultType).getResultList();
    }

    public static class EntityNotFoundException extends RuntimeException {
        public EntityNotFoundException(String type, String id) {
            super("No se encontró el recurso solicitado.");
        }
    }
}
