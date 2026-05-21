package app.sabios.core.user.infrastructure.listener.email;

import app.sabios.core.user.domain.event.UserEmailVerified;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.SpringEvent;
import app.sabios.shared.infrastructure.async.AsyncConfig;
import app.sabios.shared.infrastructure.email.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;

/**
 * Sends the welcome email after a user successfully verifies their address.
 */
@Component
public class OnUserEmailVerifiedSendWelcomeEmailSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnUserEmailVerifiedSendWelcomeEmailSpringListener.class);

    private final UserRepository userRepository;
    private final EmailService emailService;

    public OnUserEmailVerifiedSendWelcomeEmailSpringListener(UserRepository userRepository, EmailService emailService) {
        this.userRepository = userRepository;
        this.emailService = emailService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<UserEmailVerified> event) {
        String userId = event.getDomainEvent().userId();
        if (userId == null) return;
        User user = userRepository.findBy(userId).orElse(null);
        if (user == null) return;
        if (!user.emailNotificationsEnabled()) {
            log.debug("[email] skipped welcome — opted out, userId={}", userId);
            return;
        }
        emailService.send(
            user.email(),
            "¡Bienvenido a Sabios! · Porra del Mundial 2026",
            "welcome",
            Map.of(
                "displayName", user.displayName() == null ? "sabio" : user.displayName()
            )
        );
    }
}
