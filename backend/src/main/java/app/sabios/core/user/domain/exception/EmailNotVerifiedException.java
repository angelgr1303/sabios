package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when a state-changing endpoint requires the caller to have verified
 * their email but {@code user.emailVerified} is still {@code false}.
 *
 * <p>Mapped to HTTP {@code 403 FORBIDDEN} with code {@code EMAIL_NOT_VERIFIED}
 * so the frontend can re-prompt with the existing verification banner.</p>
 */
public class EmailNotVerifiedException extends DomainException {

    public EmailNotVerifiedException() {
        super(
            "EMAIL_NOT_VERIFIED",
            "Verifica tu correo electrónico para continuar."
        );
    }
}
