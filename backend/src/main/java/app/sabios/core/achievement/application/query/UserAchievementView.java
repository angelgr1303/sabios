package app.sabios.core.achievement.application.query;

import java.time.LocalDateTime;

/**
 * Read model for an achievement with its unlock status for a specific user.
 *
 * <p>{@code unlockedAt} is null when the achievement is still locked.
 */
public class UserAchievementView {

    public String key;
    public String name;
    public String description;
    public String icon;
    public String tier;
    public LocalDateTime unlockedAt;

    public UserAchievementView() {
    }

    public UserAchievementView(String key, String name, String description, String icon, String tier, LocalDateTime unlockedAt) {
        this.key = key;
        this.name = name;
        this.description = description;
        this.icon = icon;
        this.tier = tier;
        this.unlockedAt = unlockedAt;
    }
}
