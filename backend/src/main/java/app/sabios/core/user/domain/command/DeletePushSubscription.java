package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to remove a Web Push subscription by endpoint for the
 * authenticated user.
 */
public record DeletePushSubscription(
    String userId,
    String endpoint
) implements Command {
}
