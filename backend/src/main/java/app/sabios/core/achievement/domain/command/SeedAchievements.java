package app.sabios.core.achievement.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Seeds the achievement reference table on first boot.
 */
public record SeedAchievements() implements Command {
}
