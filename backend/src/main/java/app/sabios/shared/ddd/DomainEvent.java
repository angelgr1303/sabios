package app.sabios.shared.ddd;

import java.time.Instant;
import java.util.UUID;

/**
 * Base class for all domain events.
 *
 * Events carry the originating command so listeners can access the full
 * mutation context (who, what, when).
 *
 * @param <T> the command type that triggered this event
 */
public abstract class DomainEvent<T extends Command> {

    private final String eventId;
    private final Instant occurredOn;
    private final T command;

    protected DomainEvent() {
        this.eventId = UUID.randomUUID().toString();
        this.occurredOn = Instant.now();
        this.command = null;
    }

    protected DomainEvent(T command) {
        this.eventId = UUID.randomUUID().toString();
        this.occurredOn = Instant.now();
        this.command = command;
    }

    public String eventId() {
        return eventId;
    }

    public Instant occurredOn() {
        return occurredOn;
    }

    public T command() {
        return command;
    }
}
