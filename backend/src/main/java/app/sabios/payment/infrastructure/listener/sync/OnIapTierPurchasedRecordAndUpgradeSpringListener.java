package app.sabios.payment.infrastructure.listener.sync;

import app.sabios.payment.domain.command.RecordIapTierPurchase;
import app.sabios.payment.domain.event.IapTierPurchased;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.UUID;

/**
 * Applies a league tier upgrade when a native IAP (RevenueCat) purchase lands.
 * Mirror of {@link OnIapCoinsPurchasedCreditCoinsSpringListener} for the tier
 * product.
 *
 * <p>Runs AFTER_COMMIT in a fresh REQUIRES_NEW transaction. The dispatched
 * {@code RecordIapTierPurchase} is <b>idempotent</b> by transaction id and
 * never throws on attribution/guard problems (archived league, tier already
 * active…): those are recorded + audited for manual review so the webhook
 * always answers 200 — a retry can never fix them.</p>
 */
@Component
public class OnIapTierPurchasedRecordAndUpgradeSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnIapTierPurchasedRecordAndUpgradeSpringListener.class);

    private final CommandBus bus;

    public OnIapTierPurchasedRecordAndUpgradeSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<IapTierPurchased> event) {
        IapTierPurchased purchased = event.getDomainEvent();
        if (purchased == null) return;

        if (purchased.userId() == null || purchased.leagueId() == null || purchased.transactionId() == null) {
            log.warn("[premium] IapTierPurchased missing userId/leagueId/transactionId — skipping upgrade");
            return;
        }

        bus.handle(new RecordIapTierPurchase(
            UUID.randomUUID().toString(),
            purchased.transactionId(),
            purchased.userId(),
            purchased.leagueId(),
            purchased.tier(),
            purchased.productId(),
            purchased.environment()
        ));
    }
}
