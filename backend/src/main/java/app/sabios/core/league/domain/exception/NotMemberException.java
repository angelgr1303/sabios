package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class NotMemberException extends DomainException {

    public NotMemberException(String leagueId, String userId) {
        super("NOT_MEMBER", "No eres miembro de esta liga.");
    }
}
