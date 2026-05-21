package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to consume an email-verification token.
 *
 * <p>Handler verifies the token is unused + unexpired, then marks both the
 * token consumed and the user's email verified.</p>
 */
public record ConsumeEmailVerificationToken(String token) implements Command {}
