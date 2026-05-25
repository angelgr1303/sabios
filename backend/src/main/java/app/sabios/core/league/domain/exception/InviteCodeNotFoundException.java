package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class InviteCodeNotFoundException extends DomainException {

    public InviteCodeNotFoundException(String inviteCode) {
        super("INVITE_CODE_NOT_FOUND", "No se encontró ninguna liga con ese código de invitación.");
    }
}
