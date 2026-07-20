package app.sabios.payment.domain.event;

import app.sabios.payment.domain.command.HandleRevenueCatWebhook;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when RevenueCat confirms a native in-app purchase of a league tier
 * upgrade ({@code app.sabios.tier.pro} | {@code app.sabios.tier.platinum}).
 * Mirror of {@link IapCoinsPurchased} for the tier product — the league to
 * upgrade travels as the {@code league_id} subscriber attribute the app sets
 * right before purchasing.
 *
 * <p>{@code transactionId} is the idempotency key for the upgrade
 * (unique on {@code iap_tier_purchase}): store retries and event re-issues
 * for the same purchase apply at most once.</p>
 */
public class IapTierPurchased extends DomainEvent<HandleRevenueCatWebhook> {

    private final String transactionId;
    private final String userId;
    private final String leagueId;
    private final String tier;
    private final String productId;
    private final String environment;

    public IapTierPurchased() {
        super();
        this.transactionId = null;
        this.userId = null;
        this.leagueId = null;
        this.tier = null;
        this.productId = null;
        this.environment = null;
    }

    public IapTierPurchased(String transactionId, String userId, String leagueId,
                            String tier, String productId, String environment) {
        super();
        this.transactionId = transactionId;
        this.userId = userId;
        this.leagueId = leagueId;
        this.tier = tier;
        this.productId = productId;
        this.environment = environment;
    }

    public String transactionId() {
        return transactionId;
    }

    public String userId() {
        return userId;
    }

    public String leagueId() {
        return leagueId;
    }

    /** {@code pro} | {@code platinum} — derived from the store product id. */
    public String tier() {
        return tier;
    }

    public String productId() {
        return productId;
    }

    /** {@code PRODUCTION} | {@code SANDBOX} (sandbox purchases also apply — App Review buys in sandbox). */
    public String environment() {
        return environment;
    }
}
