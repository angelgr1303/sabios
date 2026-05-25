package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when a supplied refresh token is missing, malformed, expired, or has
 * the wrong claim {@code type}.
 */
public class InvalidRefreshTokenException extends DomainException {

    public InvalidRefreshTokenException() {
        super("INVALID_REFRESH_TOKEN", "La sesión ha expirado. Vuelve a iniciar sesión.");
    }
}
