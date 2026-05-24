package app.sabios.core.achievement.application.command;

import app.sabios.core.achievement.domain.command.UnlockAchievement;
import app.sabios.core.achievement.domain.event.AchievementUnlocked;
import app.sabios.core.achievement.domain.model.UserAchievement;
import app.sabios.core.achievement.domain.model.UserAchievementRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Unlocks an achievement for a user. Idempotent — skips if already unlocked.
 */
@Component
public class UnlockAchievementHandler implements CommandHandler<UnlockAchievement> {

    private final UserAchievementRepository repository;

    public UnlockAchievementHandler(UserAchievementRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(UnlockAchievement command) {
        if (repository.existsByUserIdAndKey(command.userId(), command.achievementKey())) {
            return null; // Already unlocked — no-op.
        }

        UserAchievement ua = new UserAchievement(command.id(), command.userId(), command.achievementKey());
        repository.save(ua);

        DomainEventPublisher.publish(new AchievementUnlocked(command));
        return null;
    }
}
