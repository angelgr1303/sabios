package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class InvalidResetTokenException extends DomainException {

    public InvalidResetTokenException() {
        super("invalid_reset_token", "Reset link is invalid or has expired.");
    }
}
