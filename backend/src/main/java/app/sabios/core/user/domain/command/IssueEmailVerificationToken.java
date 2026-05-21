package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to issue a fresh email-verification token for a user.
 *
 * <p>Handler creates the row + dispatches the magic-link email through the
 * {@code EmailService}. Idempotent at the use-case level (re-issuing simply
 * inserts a new token; old tokens stay valid until they expire).</p>
 */
public record IssueEmailVerificationToken(String userId) implements Command {}
