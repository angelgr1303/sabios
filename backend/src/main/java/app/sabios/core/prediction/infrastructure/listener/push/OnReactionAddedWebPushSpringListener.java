package app.sabios.core.prediction.infrastructure.listener.push;

import app.sabios.core.prediction.domain.event.reaction.ReactionAdded;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.SpringEvent;
import app.sabios.shared.infrastructure.async.AsyncConfig;
import app.sabios.shared.infrastructure.push.WebPushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * When someone reacts to a prediction, send a push notification to the
 * prediction owner.
 */
@Component
public class OnReactionAddedWebPushSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnReactionAddedWebPushSpringListener.class);

    private final UserRepository userRepository;
    private final WebPushService webPushService;

    public OnReactionAddedWebPushSpringListener(
        UserRepository userRepository,
        WebPushService webPushService
    ) {
        this.userRepository = userRepository;
        this.webPushService = webPushService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<ReactionAdded> event) {
        if (!webPushService.isEnabled()) return;

        var domain = event.getDomainEvent();
        var command = domain.command();
        if (command == null) return;

        String predictionOwnerId = domain.predictionOwnerId();
        if (predictionOwnerId == null) return;

        // Don't notify yourself (should never happen due to handler guard, but be safe).
        if (predictionOwnerId.equals(command.userId())) return;

        User reactor = userRepository.findBy(command.userId()).orElse(null);
        String reactorName = reactor == null || reactor.displayName() == null
            ? "Un sabio" : reactor.displayName();

        String emoji = command.emoji();
        String body = reactorName + " reaccionó " + emoji + " a tu predicción";

        webPushService.send(
            predictionOwnerId,
            "Sabios",
            body,
            "/home/matches"
        );

        log.info("[webpush-notify] reaction-added push — predictionOwner={}, reactor={}",
            predictionOwnerId, command.userId());
    }
}
