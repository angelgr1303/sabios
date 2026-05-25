package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class AlreadyMemberException extends DomainException {

    public AlreadyMemberException(String leagueId, String userId) {
        super("ALREADY_MEMBER", "Ya eres miembro de esta liga.");
    }
}
