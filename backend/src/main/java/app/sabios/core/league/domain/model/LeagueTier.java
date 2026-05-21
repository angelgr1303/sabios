package app.sabios.core.league.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object for a league's pricing tier.
 *
 * <p>String-backed ({@code free}, {@code pro}) so new tiers can be introduced
 * without recompiling clients or migrating columns. See {@code ExampleStatus}
 * for the canonical pattern.</p>
 */
@Embeddable
@Access(AccessType.FIELD)
public class LeagueTier {

    public static final String FREE     = "free";
    public static final String PRO      = "pro";
    public static final String PLATINUM = "platinum";

    private static final List<String> VALUES = List.of(FREE, PRO, PLATINUM);

    @Column(name = "tier", length = 16, nullable = false)
    private String value;

    protected LeagueTier() {
        // Hibernate requires a no-arg ctor.
    }

    private LeagueTier(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid LeagueTier: " + value);
        }
        this.value = value;
    }

    public static LeagueTier free()     { return new LeagueTier(FREE); }
    public static LeagueTier pro()      { return new LeagueTier(PRO); }
    public static LeagueTier platinum() { return new LeagueTier(PLATINUM); }

    public static LeagueTier of(String value) { return new LeagueTier(value); }

    public boolean isFree()     { return FREE.equals(value); }
    public boolean isPro()      { return PRO.equals(value); }
    public boolean isPlatinum() { return PLATINUM.equals(value); }
    /** True for any paid tier (pro OR platinum). */
    public boolean isPaid()     { return isPro() || isPlatinum(); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof LeagueTier other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
