package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class InvalidVerificationTokenException extends DomainException {

    public InvalidVerificationTokenException() {
        super("invalid_verification_token", "El enlace de verificación no es válido o ha expirado.");
    }
}
