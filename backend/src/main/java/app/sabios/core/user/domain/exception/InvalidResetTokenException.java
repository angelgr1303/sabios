package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class InvalidResetTokenException extends DomainException {

    public InvalidResetTokenException() {
        super("invalid_reset_token", "El enlace para restablecer la contraseña no es válido o ha expirado.");
    }
}
