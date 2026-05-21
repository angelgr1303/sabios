package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to authenticate an existing user with email + password.
 */
public record LoginUser(String email, String password) implements Command {
}
