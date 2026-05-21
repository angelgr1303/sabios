package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class NotLeagueOwnerException extends DomainException {

    public NotLeagueOwnerException(String leagueId, String userId) {
        super("NOT_LEAGUE_OWNER",
            "User " + userId + " is not the owner of league " + leagueId + ".");
    }
}
