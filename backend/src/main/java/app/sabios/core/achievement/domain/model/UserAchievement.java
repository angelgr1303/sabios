package app.sabios.core.achievement.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

/**
 * Records that a specific user has unlocked a specific achievement.
 *
 * <p>Unique on {@code (user_id, achievement_key)} to guarantee idempotent
 * unlock — the handler silently skips duplicates.
 */
@Entity
@Table(
    name = "user_achievement",
    uniqueConstraints = @UniqueConstraint(
        name = "ux_user_achievement",
        columnNames = {"user_id", "achievement_key"}
    ),
    indexes = {
        @Index(name = "ix_user_achievement_user", columnList = "user_id")
    }
)
@Access(AccessType.FIELD)
public class UserAchievement {

    @Id
    @Column(length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    @Column(name = "achievement_key", length = 64, nullable = false)
    private String achievementKey;

    @Column(name = "unlocked_at", nullable = false)
    private LocalDateTime unlockedAt;

    protected UserAchievement() {
        // Hibernate requires a no-arg ctor.
    }

    public UserAchievement(String id, String userId, String achievementKey) {
        this.id = id;
        this.userId = userId;
        this.achievementKey = achievementKey;
        this.unlockedAt = LocalDateTime.now();
    }

    public String id()                   { return id; }
    public String userId()               { return userId; }
    public String achievementKey()       { return achievementKey; }
    public LocalDateTime unlockedAt()    { return unlockedAt; }
}
