package app.sabios.core.domain.model.example;

import app.sabios.core.domain.command.example.CreateExample;
import app.sabios.core.domain.command.example.PublishExample;
import app.sabios.core.domain.command.example.UpdateExample;
import app.sabios.core.domain.event.example.ExampleCreated;
import app.sabios.core.domain.event.example.ExamplePublished;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * Canonical aggregate demonstrating the DDD conventions:
 *
 * <ul>
 *   <li>{@code @Entity} + {@code @Access(AccessType.FIELD)}.</li>
 *   <li>Protected no-arg constructor for Hibernate.</li>
 *   <li>Public constructor that takes the creation {@link app.sabios.shared.ddd.Command}.</li>
 *   <li>Mutator methods take Commands.</li>
 *   <li>Events published via {@link DomainEventPublisher#publish} in the ctor and mutators.</li>
 *   <li>{@link ExampleStatus} is an {@code @Embeddable} value object (not a Java enum).</li>
 * </ul>
 */
@Entity
@Table(name = "example")
@Access(AccessType.FIELD)
public class Example extends AggregateRoot {

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false)
    private int value;

    @Embedded
    private ExampleStatus status;

    protected Example() {
        // Hibernate requires a no-arg ctor.
    }

    public Example(CreateExample command) {
        super(command.id());
        this.name = command.name();
        this.value = command.value();
        this.status = ExampleStatus.draft();

        DomainEventPublisher.publish(new ExampleCreated(command));
    }

    public void update(UpdateExample command) {
        if (this.status.isArchived()) {
            throw new IllegalStateException("Cannot update an archived example.");
        }
        this.name = command.name();
        this.value = command.value();
        touch();
    }

    public void publish(PublishExample command) {
        if (!this.status.isDraft()) {
            throw new IllegalStateException("Only drafts can be published.");
        }
        this.status = ExampleStatus.published();
        touch();

        DomainEventPublisher.publish(new ExamplePublished(command));
    }

    public void archive() {
        this.status = ExampleStatus.archived();
        touch();
    }

    // --- Accessors -------------------------------------------------------------

    public String name() { return name; }
    public int value()   { return value; }
    public ExampleStatus status() { return status; }
}
