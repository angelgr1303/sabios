package app.sabios.payment.infrastructure.listener.sync;

import app.sabios.core.wallet.domain.command.CreditCoins;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.payment.domain.event.CoinsPurchased;
import app.sabios.payment.infrastructure.config.CoinPackConfig;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Credits SabiCoins to a user when their coin-pack Stripe Checkout completes.
 *
 * <p>Bridges {@code payment} → {@code core/wallet}. When a
 * {@link app.sabios.payment.domain.model.CheckoutSession} for a coin pack flips
 * to completed (webhook OR client-driven complete), the aggregate publishes
 * {@link CoinsPurchased}; this listener resolves the pack → amount
 * server-side and dispatches {@link CreditCoins}.
 *
 * <p>Runs AFTER_COMMIT in a fresh REQUIRES_NEW transaction so the side effect
 * cannot poison the payment tx. Calling the bus from an AFTER_COMMIT listener is
 * the sanctioned cross-command chaining path (never from inside a CommandHandler).
 *
 * <p><b>Idempotent</b> via the wallet: {@code refType="checkout"},
 * {@code refId=stripeSessionId} means a given checkout credits coins at most
 * once, even if Stripe retries the webhook or the client also calls complete.
 */
@Component
public class OnCoinsPurchasedCreditCoinsSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnCoinsPurchasedCreditCoinsSpringListener.class);

    private static final String REF_TYPE = "checkout";

    private final CommandBus bus;
    private final CoinPackConfig packs;

    public OnCoinsPurchasedCreditCoinsSpringListener(CommandBus bus, CoinPackConfig packs) {
        this.bus = bus;
        this.packs = packs;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<CoinsPurchased> event) {
        CoinsPurchased purchased = event.getDomainEvent();
        if (purchased == null) return;

        String userId = purchased.userId();
        String coinPack = purchased.coinPack();
        String stripeSessionId = purchased.stripeSessionId();
        if (userId == null || stripeSessionId == null) {
            log.warn("[coins] CoinsPurchased missing userId/stripeSessionId — skipping credit");
            return;
        }

        int amount = packs.amountFor(coinPack);
        if (amount <= 0) {
            log.warn("[coins] CoinsPurchased resolved amount<=0 for pack={} (sessionId={}) — skipping credit",
                coinPack, stripeSessionId);
            return;
        }

        bus.handle(new CreditCoins(
            userId,
            amount,
            CoinReason.PURCHASE,
            REF_TYPE,
            stripeSessionId
        ));

        log.info("[coins] purchase credited -- userId={}, pack={}, amount={}, stripeSessionId={}",
            userId, coinPack, amount, stripeSessionId);
    }
}
