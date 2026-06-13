package app.sabios.payment.application.command;

import app.sabios.payment.domain.command.CompleteCheckoutFromClient;
import app.sabios.payment.domain.model.CheckoutSession;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.payment.infrastructure.StripeClient;
import app.sabios.shared.ddd.CommandHandler;
import com.stripe.exception.StripeException;
import com.stripe.model.checkout.Session;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Optional;

/**
 * Handler for {@link CompleteCheckoutFromClient}.
 *
 * <p>Verifies via Stripe API that the session is paid, then flips our local
 * aggregate to completed (idempotent — re-calls become no-ops). All
 * downstream effects (entitlement, league upgrade) cascade via domain events
 * exactly like the webhook path.
 */
@Component
public class CompleteCheckoutFromClientHandler implements CommandHandler<CompleteCheckoutFromClient> {

    private static final Logger log = LoggerFactory.getLogger(CompleteCheckoutFromClientHandler.class);

    private final StripeClient stripeClient;
    private final CheckoutSessionRepository repository;

    public CompleteCheckoutFromClientHandler(StripeClient stripeClient, CheckoutSessionRepository repository) {
        this.stripeClient = stripeClient;
        this.repository = repository;
    }

    @Override
    public Object handle(CompleteCheckoutFromClient command) {
        Session stripeSession;
        try {
            stripeSession = stripeClient.fetchSession(command.stripeSessionId());
        } catch (StripeException e) {
            throw new IllegalStateException("Stripe fetch failed for session " + command.stripeSessionId() + ": " + e.getMessage(), e);
        }

        String paymentStatus = stripeSession.getPaymentStatus();
        if (!"paid".equalsIgnoreCase(paymentStatus)) {
            log.warn("CompleteCheckoutFromClient called on unpaid session {} (payment_status={}). Skipping.",
                stripeSession.getId(), paymentStatus);
            return null;
        }

        Optional<CheckoutSession> maybe = repository.findByStripeSessionId(stripeSession.getId());
        if (maybe.isEmpty()) {
            log.warn("CompleteCheckoutFromClient: no local CheckoutSession matches stripeSessionId={} — no-op",
                stripeSession.getId());
            return null;
        }

        CheckoutSession aggregate = maybe.get();

        // Verify the calling user owns this checkout session
        if (command.userId() != null && !aggregate.userId().equals(command.userId())) {
            throw new IllegalStateException(
                "Checkout session " + command.stripeSessionId() + " does not belong to user " + command.userId());
        }

        if (aggregate.status().isCompleted()) {
            log.info("CompleteCheckoutFromClient idempotent no-op for already-completed session {}",
                stripeSession.getId());
            return null;
        }

        if (aggregate.isCoinPack()) {
            aggregate.markCoinsPurchased(LocalDateTime.now());
        } else {
            aggregate.markCompleted(LocalDateTime.now());
        }
        repository.save(aggregate);
        return null;
    }
}
