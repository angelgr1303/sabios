package app.sabios.shared.ddd;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;
import java.util.ArrayDeque;
import java.util.Deque;

/**
 * Thread-local queue of domain events emitted during a command execution.
 *
 * Lifecycle (managed by {@link CommandBus}):
 * <ol>
 *   <li>{@code bind()} — before dispatching a command.</li>
 *   <li>Aggregates call {@link #publish(DomainEvent)} during their methods.</li>
 *   <li>{@code flush()} — after the handler returns successfully (before commit)
 *       the queued events are republished through Spring's
 *       {@link ApplicationEventPublisher} wrapped in {@link SpringEvent}.</li>
 *   <li>{@code unbind()} — in a finally block, unconditionally.</li>
 * </ol>
 *
 * Listeners should subscribe with
 * {@code @TransactionalEventListener(phase = AFTER_COMMIT)} to ensure their
 * side effects only run on successful commit.
 */
@Component
public class DomainEventPublisher {

    private static final ThreadLocal<Deque<DomainEvent<?>>> QUEUE = new ThreadLocal<>();
    private static ApplicationEventPublisher springPublisher;

    private final ApplicationEventPublisher publisher;

    @Autowired
    public DomainEventPublisher(ApplicationEventPublisher publisher) {
        this.publisher = publisher;
    }

    @PostConstruct
    void init() {
        springPublisher = this.publisher;
    }

    public static void bind() {
        QUEUE.set(new ArrayDeque<>());
    }

    public static void unbind() {
        QUEUE.remove();
    }

    public static void publish(DomainEvent<?> event) {
        Deque<DomainEvent<?>> queue = QUEUE.get();
        if (queue == null) {
            // Not inside a bound context — publish immediately.
            if (springPublisher != null) springPublisher.publishEvent(new SpringEvent<>(event));
            return;
        }
        queue.add(event);
    }

    public static void flush() {
        Deque<DomainEvent<?>> queue = QUEUE.get();
        if (queue == null || springPublisher == null) return;
        DomainEvent<?> event;
        while ((event = queue.poll()) != null) {
            springPublisher.publishEvent(new SpringEvent<>(event));
        }
    }
}
