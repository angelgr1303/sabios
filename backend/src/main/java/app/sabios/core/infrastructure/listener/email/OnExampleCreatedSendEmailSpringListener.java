package app.sabios.core.infrastructure.listener.email;

import app.sabios.core.domain.event.example.ExampleCreated;
import app.sabios.shared.ddd.SpringEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Canonical side-effect listener.
 *
 * <ul>
 *   <li>{@code @TransactionalEventListener(phase = AFTER_COMMIT)} ensures the
 *       email is only sent if the originating transaction committed successfully.</li>
 *   <li>Listener name follows the {@code On{Event}{Action}SpringListener} convention.</li>
 *   <li>Listener body is thin — delegates to an email service.</li>
 * </ul>
 *
 * Replace the log statement below with a call to your email bounded context.
 */
@Component
public class OnExampleCreatedSendEmailSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnExampleCreatedSendEmailSpringListener.class);

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handle(SpringEvent<ExampleCreated> event) {
        ExampleCreated domainEvent = event.getDomainEvent();
        log.info("Example created: id={}, name={} — would send welcome email here.",
            domainEvent.command().id(),
            domainEvent.command().name());
        // emailService.send(...);
    }
}
