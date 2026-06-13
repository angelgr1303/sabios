package app.sabios.payment.domain.model;

import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.payment.domain.command.MarkCheckoutCompleted;
import app.sabios.payment.domain.event.CheckoutSessionCreated;
import app.sabios.payment.domain.event.CoinsPurchased;
import app.sabios.payment.domain.event.EntitlementUpgradedToPro;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/**
 * Aggregate representing a one-shot Stripe Checkout session that — when paid —
 * upgrades a single {@code League} to Liga PRO.
 *
 * <p>The aggregate is constructed after Stripe has issued a {@code session.id}
 * because the Stripe id is part of the identity we expose externally. The
 * domain id ({@link #id}) remains an internal UUID v4 so cross-context code
 * can reference checkouts independently of Stripe.
 *
 * <p>State machine: {@code pending → completed} (happy path);
 * {@code pending → expired/failed} reserved for future flows.
 */
@Entity
@Table(
    name = "checkout_session",
    indexes = {
        // ix_checkout_user_status — user's "my purchases" view + pending-cleanup
        // job filter `WHERE user_id = ? AND status = 'pending'`.
        @Index(name = "ix_checkout_user_status", columnList = "user_id,status"),
        // ix_checkout_league_status — Stripe success page resolves the latest
        // completed session for a league to display the upgrade confirmation.
        @Index(name = "ix_checkout_league_status", columnList = "league_id,status")
    }
)
@Access(AccessType.FIELD)
public class CheckoutSession extends AggregateRoot {

    /** Distinguishes WHAT this checkout buys: {@code tier} (a league upgrade) or
     *  {@code coinpack} (a SabiCoins pack). Defaults to {@code tier} so rows and
     *  callers that predate this column behave exactly as before. */
    public static final String PRODUCT_TIER = "tier";
    public static final String PRODUCT_COINPACK = "coinpack";

    @Column(name = "stripe_session_id", length = 255, nullable = false, unique = true)
    private String stripeSessionId;

    // Nullable: coin-pack purchases are user-global and have no league. League
    // upgrades still carry a leagueId. Pre-existing tier rows already have one.
    @Column(name = "league_id", length = 36)
    private String leagueId;

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    // Product discriminator ({@code tier} | {@code coinpack}). Defaults to
    // {@code tier} at the DB level so pre-existing rows read back as tier upgrades.
    @Column(name = "product", length = 16, columnDefinition = "varchar(16) default 'tier'")
    private String product;

    // The purchased coin pack ({@code small} | {@code medium} | {@code large})
    // when {@code product == coinpack}; null for tier upgrades.
    @Column(name = "coin_pack", length = 32)
    private String coinPack;

    // The purchased tier ({@code pro} | {@code platinum}), captured at creation
    // from the same value used to pick the Stripe price. Stored locally so the
    // upgrade that fires on completion uses OUR record of what was bought rather
    // than re-reading Stripe metadata. Nullable for pre-existing rows created
    // before this column existed (all already-completed → never re-propagated).
    @Column(name = "tier", length = 16)
    private String tier;

    @Embedded
    private CheckoutStatus status;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    protected CheckoutSession() {
        // Hibernate requires a no-arg ctor.
    }

    /**
     * Build a checkout session after Stripe has responded with a session id and url.
     *
     * @param command         the originating create command (carries leagueId + userId)
     * @param stripeSessionId the id returned by Stripe (e.g. {@code cs_test_...})
     * @param checkoutUrl     the hosted checkout URL the client redirects to
     */
    public CheckoutSession(CreateCheckoutSession command, String stripeSessionId, String checkoutUrl) {
        super(command.id());
        this.stripeSessionId = stripeSessionId;
        this.leagueId = command.leagueId();
        this.userId = command.userId();
        this.tier = command.safeTier();
        this.product = command.safeProduct();
        this.coinPack = command.coinPack();
        this.status = CheckoutStatus.pending();
        this.completedAt = null;

        DomainEventPublisher.publish(new CheckoutSessionCreated(command, stripeSessionId, checkoutUrl));
    }

    /** @return {@code true} when this checkout buys a SabiCoins pack rather than a tier upgrade. */
    public boolean isCoinPack() {
        return PRODUCT_COINPACK.equals(product);
    }

    /**
     * Mark the session as completed and publish {@link EntitlementUpgradedToPro}.
     *
     * <p>Idempotent: calling {@code markCompleted} on an already-completed session
     * is a no-op (no event re-published, no timestamp update).
     */
    public void markCompleted(LocalDateTime at) {
        if (this.status.isCompleted()) {
            return;
        }
        this.status = CheckoutStatus.completed();
        this.completedAt = at;
        touch();

        DomainEventPublisher.publish(new EntitlementUpgradedToPro(
            new MarkCheckoutCompleted(stripeSessionId, leagueId, userId, tier)
        ));
    }

    /**
     * Mark a coin-pack session as completed and publish {@link CoinsPurchased}.
     *
     * <p>Mirror of {@link #markCompleted(LocalDateTime)} but for the coin-pack
     * product: it does NOT upgrade any entitlement — instead a downstream
     * AFTER_COMMIT listener credits the user's wallet.
     *
     * <p>Idempotent: a no-op on an already-completed session (no event
     * re-published, no timestamp update).
     */
    public void markCoinsPurchased(LocalDateTime at) {
        if (this.status.isCompleted()) {
            return;
        }
        this.status = CheckoutStatus.completed();
        this.completedAt = at;
        touch();

        DomainEventPublisher.publish(new CoinsPurchased(stripeSessionId, userId, coinPack));
    }

    // --- Accessors -------------------------------------------------------------

    public String stripeSessionId() { return stripeSessionId; }
    public String leagueId()        { return leagueId; }
    public String userId()          { return userId; }
    public String tier()            { return tier; }
    public String product()         { return product; }
    public String coinPack()        { return coinPack; }
    public CheckoutStatus status()  { return status; }
    public LocalDateTime completedAt() { return completedAt; }
}
