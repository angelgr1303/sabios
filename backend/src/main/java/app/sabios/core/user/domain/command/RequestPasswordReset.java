package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to request a password-reset link.
 *
 * <p>Always returns successfully — even when {@code email} doesn't match a
 * registered user — so we never leak which addresses exist in the DB.</p>
 */
public record RequestPasswordReset(String email) implements Command {}
