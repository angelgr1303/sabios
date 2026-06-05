package app.sabios.payment.application.command;

import app.sabios.payment.domain.InvalidStripeSignatureException;
import app.sabios.payment.domain.command.HandleStripeWebhook;
import app.sabios.payment.domain.model.CheckoutSession;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.payment.infrastructure.StripeClient;
import app.sabios.shared.ddd.CommandHandler;
import com.stripe.exception.EventDataObjectDeserializationException;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.model.StripeObject;
import com.stripe.model.checkout.Session;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

/**
 * Handler for {@link HandleStripeWebhook}.
 *
 * <p>Verifies the signature, then dispatches on event type. P0 only handles
 * {@code checkout.session.completed} — all other events are logged and ignored.
 *
 * <p>Idempotent: if the matching {@link CheckoutSession} is already completed
 * (e.g. Stripe retries the webhook), the call is a no-op and no event is
 * re-published — that responsibility lives on the aggregate's {@code markCompleted}.
 *
 * <p>Per skeleton rules, this handler does <strong>not</strong> call
 * {@code bus.handle(otherCommand)}. It loads the aggregate, mutates it, and
 * saves — the aggregate is responsible for publishing
 * {@code EntitlementUpgradedToPro} from inside {@code markCompleted}.
 */
@Component
public class HandleStripeWebhookHandler implements CommandHandler<HandleStripeWebhook> {

    private static final Logger log = LoggerFactory.getLogger(HandleStripeWebhookHandler.class);

    private static final String CHECKOUT_SESSION_COMPLETED = "checkout.session.completed";

    private final StripeClient stripeClient;
    private final CheckoutSessionRepository repository;

    public HandleStripeWebhookHandler(StripeClient stripeClient, CheckoutSessionRepository repository) {
        this.stripeClient = stripeClient;
        this.repository = repository;
    }

    @Override
    public Object handle(HandleStripeWebhook command) {
        Event event;
        try {
            event = stripeClient.verifyWebhook(command.rawPayload(), command.signature());
        } catch (SignatureVerificationException e) {
            throw new InvalidStripeSignatureException(e.getMessage());
        }

        String type = event.getType();
        if (!CHECKOUT_SESSION_COMPLETED.equals(type)) {
            log.info("Ignoring Stripe webhook event type: {}", type);
            return null;
        }

        Session stripeSession = (Session) extractDataObject(event);

        String leagueId = stripeSession.getClientReferenceId();
        Map<String, String> metadata = stripeSession.getMetadata();
        if (leagueId == null && metadata != null) {
            leagueId = metadata.get("leagueId");
        }
        String userId = metadata != null ? metadata.get("userId") : null;
        if (leagueId == null || userId == null) {
            log.warn("Stripe checkout.session.completed missing leagueId/userId metadata (stripeSessionId={})",
                stripeSession.getId());
            return null;
        }

        Optional<CheckoutSession> maybe = repository.findByStripeSessionId(stripeSession.getId());
        if (maybe.isEmpty()) {
            log.warn("Received checkout.session.completed for unknown stripeSessionId={} — no-op",
                stripeSession.getId());
            return null;
        }

        CheckoutSession aggregate = maybe.get();
        if (aggregate.status().isCompleted()) {
            log.info("Stripe webhook idempotent no-op for already-completed session {}", stripeSession.getId());
            return null;
        }

        aggregate.markCompleted(LocalDateTime.now());
        repository.save(aggregate);
        return null;
    }

    /**
     * Extracts the event's embedded data object.
     *
     * <p>{@code getObject()} returns empty when the webhook event's Stripe API
     * version differs from the one pinned by stripe-java (a very common cause of
     * the previously-thrown "missing data object" error). In that case we fall
     * back to {@code deserializeUnsafe()} — safe here because the
     * {@code checkout.session} fields we read ({@code id}, {@code clientReferenceId},
     * {@code metadata}, {@code status}) are stable across API versions. This is
     * Stripe's documented pattern for version-tolerant webhook handling.
     */
    private StripeObject extractDataObject(Event event) {
        EventDataObjectDeserializer deserializer = event.getDataObjectDeserializer();
        return deserializer.getObject().orElseGet(() -> {
            try {
                return deserializer.deserializeUnsafe();
            } catch (EventDataObjectDeserializationException e) {
                throw new IllegalStateException(
                    "Stripe checkout.session.completed event missing data object", e);
            }
        });
    }
}
