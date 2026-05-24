package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when the Google id_token cannot be validated: expired, wrong
 * audience, bad issuer, or structurally invalid.
 */
public class InvalidGoogleTokenException extends DomainException {

    public InvalidGoogleTokenException() {
        super("INVALID_GOOGLE_TOKEN", "El token de Google no es valido o ha expirado.");
    }
}
