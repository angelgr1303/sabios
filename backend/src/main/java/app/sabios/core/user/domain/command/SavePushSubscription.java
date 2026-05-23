package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to save (create or update) a Web Push subscription for the
 * authenticated user. Idempotent on {@code (userId, endpoint)}.
 */
public record SavePushSubscription(
    String userId,
    String endpoint,
    String p256dh,
    String auth
) implements Command {
}
