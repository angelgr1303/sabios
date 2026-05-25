package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when login fails for any credential-related reason (unknown email,
 * wrong password, etc.). The message is deliberately generic so the response
 * does not leak whether the email exists.
 */
public class InvalidCredentialsException extends DomainException {

    public InvalidCredentialsException() {
        super("INVALID_CREDENTIALS", "Email o contraseña incorrectos.");
    }
}
