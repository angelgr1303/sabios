package app.sabios.payment.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Outcome of a native IAP tier purchase once the webhook lands.
 *
 * <p>{@code applied} is the happy path. The {@code skipped_*} statuses mean the
 * user PAID but the upgrade could not be applied automatically (archived
 * league, tier already active, league id unknown) — those rows are the manual
 * reconciliation queue, surfaced via audit log, never swallowed.</p>
 */
@Embeddable
@Access(AccessType.FIELD)
public class IapTierPurchaseStatus {

    public static final String APPLIED                = "applied";
    public static final String SKIPPED_ARCHIVED       = "skipped_archived";
    public static final String SKIPPED_ALREADY_TIER   = "skipped_already_tier";
    public static final String SKIPPED_UNKNOWN_LEAGUE = "skipped_unknown_league";

    private static final List<String> VALUES =
        List.of(APPLIED, SKIPPED_ARCHIVED, SKIPPED_ALREADY_TIER, SKIPPED_UNKNOWN_LEAGUE);

    @Column(name = "status", length = 32, nullable = false)
    private String value;

    protected IapTierPurchaseStatus() {
        // Hibernate requires a no-arg ctor.
    }

    private IapTierPurchaseStatus(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid IapTierPurchaseStatus: " + value);
        }
        this.value = value;
    }

    public static IapTierPurchaseStatus applied()              { return new IapTierPurchaseStatus(APPLIED); }
    public static IapTierPurchaseStatus skippedArchived()      { return new IapTierPurchaseStatus(SKIPPED_ARCHIVED); }
    public static IapTierPurchaseStatus skippedAlreadyTier()   { return new IapTierPurchaseStatus(SKIPPED_ALREADY_TIER); }
    public static IapTierPurchaseStatus skippedUnknownLeague() { return new IapTierPurchaseStatus(SKIPPED_UNKNOWN_LEAGUE); }

    public boolean isApplied() { return APPLIED.equals(value); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof IapTierPurchaseStatus other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
