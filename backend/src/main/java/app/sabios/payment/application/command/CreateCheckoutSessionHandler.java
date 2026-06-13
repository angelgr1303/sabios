package app.sabios.payment.application.command;

import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.payment.domain.model.CheckoutSession;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.payment.infrastructure.StripeClient;
import app.sabios.payment.infrastructure.StripeSessionResponse;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Handler for {@link CreateCheckoutSession}.
 *
 * <p>Flow:
 * <ol>
 *   <li>Call Stripe to create a hosted checkout session (returns id + url).</li>
 *   <li>Persist a {@link CheckoutSession} aggregate in {@code pending} status — it
 *       publishes {@code CheckoutSessionCreated}.</li>
 *   <li>Return the hosted checkout URL so the controller can hand it to the client.</li>
 * </ol>
 */
@Component
public class CreateCheckoutSessionHandler implements CommandHandler<CreateCheckoutSession> {

    private final StripeClient stripeClient;
    private final CheckoutSessionRepository repository;

    public CreateCheckoutSessionHandler(StripeClient stripeClient, CheckoutSessionRepository repository) {
        this.stripeClient = stripeClient;
        this.repository = repository;
    }

    @Override
    public Object handle(CreateCheckoutSession command) {
        StripeSessionResponse stripe = command.isCoinPack()
            ? stripeClient.createCoinPackCheckoutSession(command.userId(), command.coinPack(), command.coinPriceIdOverride())
            : stripeClient.createCheckoutSession(command.leagueId(), command.userId(), command.safeTier());
        CheckoutSession session = new CheckoutSession(command, stripe.id(), stripe.url());
        repository.save(session);
        return stripe.url();
    }
}
