package app.sabios.core.achievement.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link UserAchievement}.
 */
public interface UserAchievementRepository {

    UserAchievement save(UserAchievement userAchievement);

    List<UserAchievement> findByUserId(String userId);

    Optional<UserAchievement> findByUserIdAndKey(String userId, String achievementKey);

    boolean existsByUserIdAndKey(String userId, String achievementKey);
}
