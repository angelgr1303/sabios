package app.sabios.core.league.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object for the lifecycle status of a {@link Membership}.
 *
 * <p>Active memberships count towards the league seat cap. Left/kicked
 * memberships are kept for audit but excluded from counts.</p>
 */
@Embeddable
@Access(AccessType.FIELD)
public class MembershipStatus {

    public static final String ACTIVE = "active";
    public static final String LEFT   = "left";
    public static final String KICKED = "kicked";

    private static final List<String> VALUES = List.of(ACTIVE, LEFT, KICKED);

    @Column(name = "status", length = 16, nullable = false)
    private String value;

    protected MembershipStatus() {
        // Hibernate requires a no-arg ctor.
    }

    private MembershipStatus(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid MembershipStatus: " + value);
        }
        this.value = value;
    }

    public static MembershipStatus active() { return new MembershipStatus(ACTIVE); }
    public static MembershipStatus left()   { return new MembershipStatus(LEFT); }
    public static MembershipStatus kicked() { return new MembershipStatus(KICKED); }

    public static MembershipStatus of(String value) { return new MembershipStatus(value); }

    public boolean isActive() { return ACTIVE.equals(value); }
    public boolean isLeft()   { return LEFT.equals(value); }
    public boolean isKicked() { return KICKED.equals(value); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof MembershipStatus other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
