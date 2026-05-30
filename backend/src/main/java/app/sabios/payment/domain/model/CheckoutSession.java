package app.sabios.payment.domain.model;

import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.payment.domain.command.MarkCheckoutCompleted;
import app.sabios.payment.domain.event.CheckoutSessionCreated;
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

    @Column(name = "stripe_session_id", length = 255, nullable = false, unique = true)
    private String stripeSessionId;

    @Column(name = "league_id", length = 36, nullable = false)
    private String leagueId;

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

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
        this.status = CheckoutStatus.pending();
        this.completedAt = null;

        DomainEventPublisher.publish(new CheckoutSessionCreated(command, stripeSessionId, checkoutUrl));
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

    // --- Accessors -------------------------------------------------------------

    public String stripeSessionId() { return stripeSessionId; }
    public String leagueId()        { return leagueId; }
    public String userId()          { return userId; }
    public String tier()            { return tier; }
    public CheckoutStatus status()  { return status; }
    public LocalDateTime completedAt() { return completedAt; }
}
