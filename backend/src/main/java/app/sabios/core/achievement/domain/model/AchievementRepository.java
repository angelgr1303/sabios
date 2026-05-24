package app.sabios.core.achievement.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link Achievement} reference data.
 */
public interface AchievementRepository {

    Achievement save(Achievement achievement);

    List<Achievement> all();

    Optional<Achievement> findByKey(String key);
}
