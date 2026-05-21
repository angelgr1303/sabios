package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised by {@code RegisterUserHandler} when the supplied email already
 * belongs to an existing user.
 */
public class EmailAlreadyRegisteredException extends DomainException {

    public EmailAlreadyRegisteredException(String email) {
        super("EMAIL_ALREADY_REGISTERED", "Email already registered: " + email);
    }
}
