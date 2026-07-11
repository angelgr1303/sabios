package app.sabios.payment.infrastructure.listener.sync;

import app.sabios.core.wallet.domain.command.CreditCoins;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.payment.domain.event.IapCoinsPurchased;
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
 * Credits SabiCoins when a native IAP (RevenueCat) purchase lands. Mirror of
 * {@link OnCoinsPurchasedCreditCoinsSpringListener} for the store path.
 *
 * <p>Runs AFTER_COMMIT in a fresh REQUIRES_NEW transaction. <b>Idempotent</b>
 * via the wallet: refType={@code revenuecat}, refId={@code transactionId} —
 * store retries / duplicate webhook deliveries credit at most once.</p>
 */
@Component
public class OnIapCoinsPurchasedCreditCoinsSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnIapCoinsPurchasedCreditCoinsSpringListener.class);

    private static final String REF_TYPE = "revenuecat";

    private final CommandBus bus;
    private final CoinPackConfig packs;

    public OnIapCoinsPurchasedCreditCoinsSpringListener(CommandBus bus, CoinPackConfig packs) {
        this.bus = bus;
        this.packs = packs;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<IapCoinsPurchased> event) {
        IapCoinsPurchased purchased = event.getDomainEvent();
        if (purchased == null) return;

        String userId = purchased.userId();
        String transactionId = purchased.transactionId();
        if (userId == null || transactionId == null) {
            log.warn("[coins] IapCoinsPurchased missing userId/transactionId — skipping credit");
            return;
        }

        int amount = packs.amountFor(purchased.coinPack());
        if (amount <= 0) {
            log.warn("[coins] IapCoinsPurchased resolved amount<=0 for pack={} (tx={}) — skipping credit",
                purchased.coinPack(), transactionId);
            return;
        }

        bus.handle(new CreditCoins(
            userId,
            amount,
            CoinReason.PURCHASE,
            REF_TYPE,
            transactionId
        ));

        log.info("[coins] IAP purchase credited -- userId={}, pack={}, amount={}, tx={}, env={}",
            userId, purchased.coinPack(), amount, transactionId, purchased.environment());
    }
}
