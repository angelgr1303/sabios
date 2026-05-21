package app.sabios.core.admin.application.command;

import app.sabios.core.admin.domain.command.ForceCompleteCheckout;
import app.sabios.payment.domain.model.CheckoutSession;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Admin force-completes a Stripe checkout session — bypasses the Stripe API
 * verification step (used by {@code CompleteCheckoutFromClientHandler}). The
 * aggregate's {@code markCompleted} is idempotent and publishes
 * {@code EntitlementUpgradedToPro}, so the league tier flips through the
 * existing AFTER_COMMIT listener chain.
 */
@Component
public class ForceCompleteCheckoutHandler implements CommandHandler<ForceCompleteCheckout> {

    private static final Logger log = LoggerFactory.getLogger(ForceCompleteCheckoutHandler.class);

    private final CheckoutSessionRepository repository;

    public ForceCompleteCheckoutHandler(CheckoutSessionRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(ForceCompleteCheckout command) {
        CheckoutSession session = repository.find(command.checkoutSessionId());
        if (session.status().isCompleted()) {
            log.info("[admin] force-complete idempotent no-op for already-completed session {}", session.id());
            return session.id();
        }
        session.markCompleted(LocalDateTime.now());
        repository.save(session);
        log.info("[admin] force-completed checkout {} (league {})", session.id(), session.leagueId());
        return session.id();
    }
}
