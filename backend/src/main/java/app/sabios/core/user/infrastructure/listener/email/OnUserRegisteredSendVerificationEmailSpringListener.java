package app.sabios.core.user.infrastructure.listener.email;

import app.sabios.core.user.domain.command.IssueEmailVerificationToken;
import app.sabios.core.user.domain.event.UserRegistered;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import app.sabios.shared.infrastructure.async.AsyncConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * After a successful registration commit, issues an email-verification token
 * and dispatches the magic-link email through {@code EmailService}.
 *
 * <p>Runs in a fresh transaction so a failure here never rolls back the
 * registration itself.</p>
 */
@Component
public class OnUserRegisteredSendVerificationEmailSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnUserRegisteredSendVerificationEmailSpringListener.class);

    private final CommandBus bus;

    public OnUserRegisteredSendVerificationEmailSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<UserRegistered> event) {
        var domain = event.getDomainEvent();
        if (domain.command() == null) return;
        String userId = domain.command().id();
        try {
            bus.handle(new IssueEmailVerificationToken(userId));
        } catch (Exception ex) {
            log.warn("[email] failed to issue verification token — userId={}, err={}", userId, ex.getMessage());
        }
    }
}
