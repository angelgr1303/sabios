package app.sabios.payment.application.command;

import app.sabios.core.league.application.LeagueSeasonState;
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
    private final LeagueSeasonState seasonState;

    public CreateCheckoutSessionHandler(StripeClient stripeClient, CheckoutSessionRepository repository,
                                        LeagueSeasonState seasonState) {
        this.stripeClient = stripeClient;
        this.repository = repository;
        this.seasonState = seasonState;
    }

    @Override
    public Object handle(CreateCheckoutSession command) {
        // Nadie debe poder PAGAR un upgrade de una liga cuya temporada terminó
        // (los packs de SabiCoins son globales de usuario y no se bloquean).
        if (!command.isCoinPack() && command.leagueId() != null
                && seasonState.seasonFinished(command.leagueId())) {
            throw new IllegalStateException("La temporada de esta liga ha terminado: no se puede mejorar una liga archivada.");
        }
        StripeSessionResponse stripe = command.isCoinPack()
            ? stripeClient.createCoinPackCheckoutSession(command.userId(), command.coinPack(), command.coinPriceIdOverride())
            : stripeClient.createCheckoutSession(command.leagueId(), command.userId(), command.safeTier());
        CheckoutSession session = new CheckoutSession(command, stripe.id(), stripe.url());
        repository.save(session);
        return stripe.url();
    }
}
