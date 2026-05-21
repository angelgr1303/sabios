package app.sabios.shared.ddd;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.Version;

import java.time.LocalDateTime;

/**
 * Convenience base class for aggregate roots.
 *
 * Provides a String-based {@code id} (length 36, UUIDv4), created/updated
 * timestamps, and an optimistic locking {@code version}. All aggregates
 * extending this class must use {@code @Access(AccessType.FIELD)}.
 *
 * Aggregates are responsible for publishing their own {@link DomainEvent}s
 * via {@code DomainEventPublisher.publish(...)} inside their constructors
 * and mutator methods.
 */
@MappedSuperclass
@Access(AccessType.FIELD)
public abstract class AggregateRoot {

    @Id
    @Column(length = 36, nullable = false, updatable = false)
    protected String id;

    @Column(name = "created_at", nullable = false, updatable = false)
    protected LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    protected LocalDateTime updatedAt;

    @Version
    @Column(nullable = false)
    protected Long version;

    protected AggregateRoot() {
        // Hibernate requires a no-arg ctor.
    }

    protected AggregateRoot(String id) {
        this.id = id;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = this.createdAt;
    }

    public String id() {
        return id;
    }

    public LocalDateTime createdAt() {
        return createdAt;
    }

    public LocalDateTime updatedAt() {
        return updatedAt;
    }

    protected void touch() {
        this.updatedAt = LocalDateTime.now();
    }
}
