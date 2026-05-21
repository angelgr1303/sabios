package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to consume a password-reset token and set a new password.
 */
public record ResetPassword(String token, String newPassword) implements Command {}
