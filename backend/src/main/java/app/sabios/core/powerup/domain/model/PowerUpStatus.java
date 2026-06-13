package app.sabios.core.powerup.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object tracking the lifecycle of a {@link PowerUpUsage}.
 *
 * <p>Per project conventions this is {@code @Embeddable} with {@code String}
 * constants — never a Java enum.
 *
 * <ul>
 *   <li>{@code pending} — created, debit + effect not yet applied (AFTER_COMMIT).</li>
 *   <li>{@code applied} — coins debited and the effect (mutation / protection) is live.</li>
 *   <li>{@code blocked} — the action was refused at validation (e.g. shielded victim).</li>
 *   <li>{@code failed}  — the debit failed (insufficient coins), nothing was applied.</li>
 * </ul>
 */
@Embeddable
@Access(AccessType.FIELD)
public class PowerUpStatus {

    public static final String PENDING = "pending";
    public static final String APPLIED = "applied";
    public static final String BLOCKED = "blocked";
    public static final String FAILED  = "failed";

    private static final List<String> VALUES = List.of(PENDING, APPLIED, BLOCKED, FAILED);

    @Column(name = "status", length = 16, nullable = false)
    private String value;

    protected PowerUpStatus() {
        // Hibernate requires a no-arg ctor.
    }

    private PowerUpStatus(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid PowerUpStatus: " + value);
        }
        this.value = value;
    }

    public static PowerUpStatus of(String value) { return new PowerUpStatus(value); }
    public static PowerUpStatus pending()         { return new PowerUpStatus(PENDING); }
    public static PowerUpStatus applied()         { return new PowerUpStatus(APPLIED); }
    public static PowerUpStatus blocked()         { return new PowerUpStatus(BLOCKED); }
    public static PowerUpStatus failed()          { return new PowerUpStatus(FAILED); }

    public String value()      { return value; }
    public boolean isPending() { return PENDING.equals(value); }
    public boolean isApplied() { return APPLIED.equals(value); }
    public boolean isBlocked() { return BLOCKED.equals(value); }
    public boolean isFailed()  { return FAILED.equals(value); }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof PowerUpStatus other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
