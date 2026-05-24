package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to authenticate (or register) a user via a Google OAuth id_token.
 *
 * The handler validates the token server-side, extracts claims, and either
 * logs in an existing user or creates a new account.
 */
public record LoginWithGoogle(String idToken) implements Command {
}
