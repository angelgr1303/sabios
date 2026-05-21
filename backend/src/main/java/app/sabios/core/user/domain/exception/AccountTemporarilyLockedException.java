package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised by the login flow when too many failed attempts have been seen for a
 * given account (or IP) inside the configured rolling window.
 *
 * <p>The message is deliberately generic — we don't reveal whether the email
 * exists, just that further attempts must wait.</p>
 *
 * <p>Mapped to HTTP {@code 423 LOCKED} by the global exception handler.</p>
 */
public class AccountTemporarilyLockedException extends DomainException {

    public AccountTemporarilyLockedException() {
        super(
            "ACCOUNT_LOCKED",
            "Demasiados intentos fallidos. Inténtalo de nuevo en unos minutos."
        );
    }
}
