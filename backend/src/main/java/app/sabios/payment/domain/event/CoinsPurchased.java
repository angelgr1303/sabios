package app.sabios.payment.domain.event;

import app.sabios.payment.domain.command.MarkCoinsPurchased;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted by the {@code CheckoutSession} aggregate when Stripe confirms payment
 * for a SabiCoins pack ({@code product == coinpack}).
 *
 * <p>Listened for by {@code payment/infrastructure/listener/sync/}
 * {@code OnCoinsPurchasedCreditCoinsSpringListener}, which credits the user's
 * wallet via {@code CreditCoins}. The granted amount is NOT carried on the
 * event — it is resolved server-side from {@code app.coins.pack.*} so the
 * client can never influence how many coins are credited.
 *
 * <p>{@code stripeSessionId} is the idempotency key for the wallet credit
 * (refType={@code checkout}, refId={@code stripeSessionId}).
 */
public class CoinsPurchased extends DomainEvent<MarkCoinsPurchased> {

    private final String stripeSessionId;
    private final String userId;
    private final String coinPack;

    public CoinsPurchased() {
        super();
        this.stripeSessionId = null;
        this.userId = null;
        this.coinPack = null;
    }

    public CoinsPurchased(String stripeSessionId, String userId, String coinPack) {
        super(new MarkCoinsPurchased(stripeSessionId, userId, coinPack));
        this.stripeSessionId = stripeSessionId;
        this.userId = userId;
        this.coinPack = coinPack;
    }

    public String stripeSessionId() {
        return stripeSessionId;
    }

    public String userId() {
        return userId;
    }

    public String coinPack() {
        return coinPack;
    }
}
