package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to change a user's display name.
 */
public record UpdateDisplayName(String id, String displayName) implements Command {
}
