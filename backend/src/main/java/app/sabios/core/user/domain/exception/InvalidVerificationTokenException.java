package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class InvalidVerificationTokenException extends DomainException {

    public InvalidVerificationTokenException() {
        super("invalid_verification_token", "Verification link is invalid or has expired.");
    }
}
