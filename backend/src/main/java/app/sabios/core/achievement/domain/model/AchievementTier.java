package app.sabios.core.achievement.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.Objects;
import java.util.Set;

/**
 * Value object for the difficulty tier of an achievement.
 *
 * <p>Per project conventions this is {@code @Embeddable} with {@code String}
 * constants — never a Java enum.
 */
@Embeddable
@Access(AccessType.FIELD)
public class AchievementTier {

    public static final String BRONZE = "bronze";
    public static final String SILVER = "silver";
    public static final String GOLD   = "gold";

    private static final Set<String> VALUES = Set.of(BRONZE, SILVER, GOLD);

    @Column(name = "tier", length = 16, nullable = false)
    private String value;

    protected AchievementTier() {
        // Hibernate requires a no-arg ctor.
    }

    private AchievementTier(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid AchievementTier: " + value);
        }
        this.value = value;
    }

    public static AchievementTier of(String value)  { return new AchievementTier(value); }
    public static AchievementTier bronze()           { return new AchievementTier(BRONZE); }
    public static AchievementTier silver()           { return new AchievementTier(SILVER); }
    public static AchievementTier gold()             { return new AchievementTier(GOLD); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof AchievementTier other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
