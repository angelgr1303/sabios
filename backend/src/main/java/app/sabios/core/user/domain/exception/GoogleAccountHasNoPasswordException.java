package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when a user whose account was created via Google OAuth tries to
 * log in with email + password. Since no password was set during Google
 * sign-up, the caller should use "Continuar con Google" instead.
 */
public class GoogleAccountHasNoPasswordException extends DomainException {

    public GoogleAccountHasNoPasswordException() {
        super(
            "GOOGLE_ACCOUNT_NO_PASSWORD",
            "Esta cuenta fue creada con Google. Usa \"Continuar con Google\" para iniciar sesion."
        );
    }
}
