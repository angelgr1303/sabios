package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to register a brand-new user.
 *
 * The {@code password} is the raw plaintext supplied by the client. The handler
 * is responsible for hashing it with the injected {@code PasswordEncoder} before
 * constructing the aggregate.
 */
public record RegisterUser(String id, String email, String password, String displayName) implements Command {
}
