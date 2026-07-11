package app.sabios.payment.domain.event;

import app.sabios.payment.domain.command.HandleRevenueCatWebhook;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when RevenueCat confirms a native in-app purchase of a SabiCoins
 * pack (StoreKit / Play Billing). Mirror of {@link CoinsPurchased} for the
 * IAP path — the granted amount is resolved server-side from
 * {@code app.coins.pack.*}, never from the client or the webhook payload.
 *
 * <p>{@code transactionId} is the idempotency key for the wallet credit
 * (refType={@code revenuecat}): store retries and event re-issues for the
 * same purchase credit at most once.</p>
 */
public class IapCoinsPurchased extends DomainEvent<HandleRevenueCatWebhook> {

    private final String transactionId;
    private final String userId;
    private final String coinPack;
    private final String environment;

    public IapCoinsPurchased() {
        super();
        this.transactionId = null;
        this.userId = null;
        this.coinPack = null;
        this.environment = null;
    }

    public IapCoinsPurchased(String transactionId, String userId, String coinPack, String environment) {
        super();
        this.transactionId = transactionId;
        this.userId = userId;
        this.coinPack = coinPack;
        this.environment = environment;
    }

    public String transactionId() {
        return transactionId;
    }

    public String userId() {
        return userId;
    }

    public String coinPack() {
        return coinPack;
    }

    /** {@code PRODUCTION} | {@code SANDBOX} (sandbox purchases also credit — App Review buys in sandbox). */
    public String environment() {
        return environment;
    }
}
