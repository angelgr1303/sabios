package app.sabios.core.achievement.infrastructure.listener.bootstrap;

import app.sabios.core.achievement.domain.command.SeedAchievements;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the achievement reference table on first boot.
 *
 * <p>Dispatches {@link SeedAchievements} on {@link ApplicationReadyEvent}.
 * The handler is idempotent — only inserts missing achievement keys.
 */
@Component
public class OnAppReadySeedAchievementsSpringListener {

    private final CommandBus bus;

    public OnAppReadySeedAchievementsSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @EventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void seedIfNeeded(ApplicationReadyEvent event) {
        bus.handle(new SeedAchievements());
    }
}
