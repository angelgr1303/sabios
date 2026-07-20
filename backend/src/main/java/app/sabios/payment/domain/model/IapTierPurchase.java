package app.sabios.payment.domain.model;

import app.sabios.payment.domain.command.MarkCheckoutCompleted;
import app.sabios.payment.domain.command.RecordIapTierPurchase;
import app.sabios.payment.domain.event.EntitlementUpgradedToPro;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Aggregate recording a native IAP league-tier purchase (RevenueCat).
 *
 * <p>Counterpart of {@link CheckoutSession} for the store path: one row per
 * store transaction (DB-enforced unique on {@code transaction_id} — the
 * idempotency backstop for duplicate webhook deliveries).</p>
 *
 * <p>When constructed with an {@code applied} status it publishes the SAME
 * payment-side {@link EntitlementUpgradedToPro} event the Stripe checkout
 * publishes on completion, so the exact same downstream chain runs
 * (entitlement flips → league tier + member cap update). The session ref is
 * {@code revenuecat:<transactionId>} to keep purchase provenance visible on
 * the entitlement row. Skipped statuses publish nothing — the handler logs
 * and audits them for manual reconciliation (the user already paid).</p>
 */
@Entity
@Table(
    name = "iap_tier_purchase",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_iap_tier_purchase_tx",
        columnNames = "transaction_id"
    )
)
@Access(AccessType.FIELD)
public class IapTierPurchase extends AggregateRoot {

    /** Prefix for the entitlement's session ref so IAP upgrades are distinguishable from Stripe ones. */
    public static final String SESSION_REF_PREFIX = "revenuecat:";

    @Column(name = "transaction_id", length = 128, nullable = false)
    private String transactionId;

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    @Column(name = "league_id", length = 36, nullable = false)
    private String leagueId;

    // The purchased tier ({@code pro} | {@code platinum}), derived from the
    // store product id server-side — never trusted from the client.
    @Column(name = "tier", length = 16, nullable = false)
    private String tier;

    @Column(name = "product_id", length = 128)
    private String productId;

    // RevenueCat environment ({@code PRODUCTION} | {@code SANDBOX}).
    @Column(name = "environment", length = 16)
    private String environment;

    @Embedded
    private IapTierPurchaseStatus status;

    protected IapTierPurchase() {
        // Hibernate requires a no-arg ctor.
    }

    public IapTierPurchase(RecordIapTierPurchase command, IapTierPurchaseStatus status) {
        super(command.id());
        this.transactionId = command.transactionId();
        this.userId = command.userId();
        this.leagueId = command.leagueId();
        this.tier = command.tier();
        this.productId = command.productId();
        this.environment = command.environment();
        this.status = status;

        if (status.isApplied()) {
            // Same event + command the Stripe path emits from markCompleted, so
            // the existing bridge listener → MarkEntitlementPro → league upgrade
            // chain applies this purchase without any parallel code path.
            DomainEventPublisher.publish(new EntitlementUpgradedToPro(new MarkCheckoutCompleted(
                SESSION_REF_PREFIX + command.transactionId(),
                command.leagueId(),
                command.userId(),
                command.tier()
            )));
        }
    }

    // --- Accessors -------------------------------------------------------------

    public String transactionId()          { return transactionId; }
    public String userId()                 { return userId; }
    public String leagueId()               { return leagueId; }
    public String tier()                   { return tier; }
    public String productId()              { return productId; }
    public String environment()            { return environment; }
    public IapTierPurchaseStatus status()  { return status; }
}
