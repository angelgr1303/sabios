package app.sabios.core.achievement.domain.event;

import app.sabios.core.achievement.domain.command.UnlockAchievement;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published when a user unlocks an achievement.
 */
public class AchievementUnlocked extends DomainEvent<UnlockAchievement> {

    private final String userId;
    private final String achievementKey;

    public AchievementUnlocked() {
        super();
        this.userId = null;
        this.achievementKey = null;
    }

    public AchievementUnlocked(UnlockAchievement command) {
        super(command);
        this.userId = command.userId();
        this.achievementKey = command.achievementKey();
    }

    public String userId()         { return userId; }
    public String achievementKey() { return achievementKey; }
}
