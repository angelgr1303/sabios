package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to exchange a valid refresh token for a fresh access+refresh pair.
 */
public record RefreshAccessToken(String refreshToken) implements Command {
}
