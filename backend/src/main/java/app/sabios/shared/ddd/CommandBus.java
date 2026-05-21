package app.sabios.shared.ddd;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Transactional command bus.
 *
 * Wraps every command in {@code REQUIRES_NEW} so each command runs in its own
 * transaction. Middleware (domain event publishing, exception translation,
 * structured error collection) is wired through proxies around this bean —
 * see {@code CommandBusConfiguration}.
 *
 * <p><strong>Rules:</strong>
 * <ul>
 *   <li>Never call {@code bus.handle()} from inside a {@link CommandHandler}.</li>
 *   <li>Use domain events to chain side effects across commands.</li>
 * </ul>
 */
@Component
public class CommandBus {

    private final SyncBus syncBus;

    public CommandBus(SyncBus syncBus) {
        this.syncBus = syncBus;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Object handle(Command command) {
        DomainEventPublisher.bind();
        try {
            Object result = syncBus.handle(command);
            DomainEventPublisher.flush();
            return result;
        } finally {
            DomainEventPublisher.unbind();
        }
    }
}
