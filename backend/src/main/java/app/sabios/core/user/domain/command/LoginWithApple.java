package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to authenticate (or register) a user via Sign in with Apple.
 *
 * <p>{@code identityToken} is the RS256 JWT issued by Apple on the device;
 * the handler validates it server-side against Apple's JWKS. {@code displayName}
 * is optional: Apple only exposes the user's name on the FIRST authorization,
 * and it travels outside the JWT, so the client forwards it when present.</p>
 */
public record LoginWithApple(String identityToken, String displayName) implements Command {
}
