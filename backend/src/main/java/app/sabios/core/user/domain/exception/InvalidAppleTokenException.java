package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when the Apple identity token cannot be validated: expired, wrong
 * audience/issuer, unknown signing key, or structurally invalid.
 */
public class InvalidAppleTokenException extends DomainException {

    public InvalidAppleTokenException() {
        super("INVALID_APPLE_TOKEN", "El token de Apple no es valido o ha expirado.");
    }
}
