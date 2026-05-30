package app.sabios.core.entitlement.domain.model;

import app.sabios.core.entitlement.domain.command.CreateEntitlement;
import app.sabios.core.entitlement.domain.command.MarkEntitlementPro;
import app.sabios.core.entitlement.domain.event.EntitlementCreated;
import app.sabios.core.entitlement.domain.event.EntitlementUpgradedToPro;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

/**
 * Aggregate root capturing whether a given league is on the free or PRO tier.
 *
 * <p>One row per league (DB-enforced unique constraint on {@code league_id}).
 * Created with tier={@code free} on {@code LeagueCreated}; flipped to
 * {@code pro} after a successful Stripe checkout completes.</p>
 *
 * <p>The {@link LeagueTier} value object is reused from the league context —
 * the two contexts share a single vocabulary for "free | pro".</p>
 */
@Entity
@Table(
    name = "entitlement",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_entitlement_league",
        columnNames = "league_id"
    )
)
@Access(AccessType.FIELD)
public class Entitlement extends AggregateRoot {

    @Column(name = "league_id", nullable = false, length = 36)
    private String leagueId;

    @Embedded
    private LeagueTier tier;

    @Column(name = "stripe_checkout_session_id", length = 128)
    private String stripeCheckoutSessionId;

    @Column(name = "purchased_at")
    private LocalDateTime purchasedAt;

    @Column(name = "purchased_by_user_id", length = 36)
    private String purchasedByUserId;

    protected Entitlement() {
        // Hibernate requires a no-arg ctor.
    }

    public Entitlement(CreateEntitlement command) {
        super(command.id());
        this.leagueId = command.leagueId();
        this.tier = LeagueTier.free();
        this.stripeCheckoutSessionId = null;
        this.purchasedAt = null;
        this.purchasedByUserId = null;

        DomainEventPublisher.publish(new EntitlementCreated(command));
    }

    public void markPro(MarkEntitlementPro command) {
        LeagueTier purchased = LeagueTier.paidOrPro(command.tier());
        if (this.tier.equals(purchased)) {
            // Idempotent — duplicate webhook delivery is a Stripe reality.
            return;
        }
        this.tier = purchased;
        this.stripeCheckoutSessionId = command.stripeCheckoutSessionId();
        this.purchasedByUserId = command.purchasedByUserId();
        this.purchasedAt = LocalDateTime.now();
        touch();

        DomainEventPublisher.publish(new EntitlementUpgradedToPro(command));
    }

    /**
     * Admin-driven tier flip (no payment). Keeps the entitlement record in
     * lockstep with {@code League.applyAdminTier} so the two contexts never
     * disagree on a league's tier. Leaves the Stripe purchase metadata
     * untouched — an admin grant is not a charge.
     */
    public void applyAdminTier(LeagueTier newTier) {
        if (this.tier.equals(newTier)) {
            return;
        }
        this.tier = newTier;
        touch();
    }

    // --- Accessors -------------------------------------------------------------

    public String leagueId()                  { return leagueId; }
    public LeagueTier tier()                  { return tier; }
    public String stripeCheckoutSessionId()   { return stripeCheckoutSessionId; }
    public LocalDateTime purchasedAt()        { return purchasedAt; }
    public String purchasedByUserId()         { return purchasedByUserId; }
}
