package app.sabios.core.achievement.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Unlocks an achievement for a user. Idempotent — if already unlocked, no-op.
 */
public record UnlockAchievement(
    String id,
    String userId,
    String achievementKey
) implements Command {
}
