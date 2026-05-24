package app.sabios.core.achievement.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Reference entity defining an available achievement.
 *
 * <p>Rows are seeded on first boot by {@code SeedAchievementsHandler}. The
 * {@code key} is the immutable business identifier; {@code id} is the
 * persistence surrogate.
 */
@Entity
@Table(
    name = "achievement",
    uniqueConstraints = @UniqueConstraint(name = "ux_achievement_key", columnNames = {"achievement_key"})
)
@Access(AccessType.FIELD)
public class Achievement {

    @Id
    @Column(length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "achievement_key", length = 64, nullable = false, updatable = false)
    private String key;

    @Column(name = "name", length = 100, nullable = false)
    private String name;

    @Column(name = "description", length = 255, nullable = false)
    private String description;

    @Column(name = "icon", length = 64, nullable = false)
    private String icon;

    @Embedded
    private AchievementTier tier;

    protected Achievement() {
        // Hibernate requires a no-arg ctor.
    }

    public Achievement(String id, String key, String name, String description, String icon, AchievementTier tier) {
        this.id = id;
        this.key = key;
        this.name = name;
        this.description = description;
        this.icon = icon;
        this.tier = tier;
    }

    public String id()          { return id; }
    public String key()         { return key; }
    public String name()        { return name; }
    public String description() { return description; }
    public String icon()        { return icon; }
    public AchievementTier tier() { return tier; }
}
