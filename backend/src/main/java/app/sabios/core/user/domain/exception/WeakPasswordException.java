package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when a chosen password fails the complexity policy: 8+ chars,
 * at least one letter and one digit.
 */
public class WeakPasswordException extends DomainException {

    public WeakPasswordException() {
        super(
            "PASSWORD_WEAK",
            "La contraseña debe tener al menos 8 caracteres e incluir una letra y un número."
        );
    }
}
