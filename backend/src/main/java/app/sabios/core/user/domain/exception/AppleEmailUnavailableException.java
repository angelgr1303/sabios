package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when a Sign in with Apple token belongs to no known account AND
 * carries no email claim, so an account cannot be created. Apple only sends
 * the email on the FIRST authorization; if that first attempt never reached
 * us, the user must revoke Sabios in Ajustes → Apple ID → Inicio de sesion
 * con Apple and try again.
 */
public class AppleEmailUnavailableException extends DomainException {

    public AppleEmailUnavailableException() {
        super("APPLE_EMAIL_UNAVAILABLE",
            "Apple no ha compartido tu email. Revoca el acceso de Sabios en "
            + "Ajustes > Apple ID > Inicio de sesion con Apple y vuelve a intentarlo.");
    }
}
