package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class LeagueRequiresProException extends DomainException {

    public LeagueRequiresProException(String leagueId) {
        super("LEAGUE_REQUIRES_PRO",
            "League " + leagueId + " must be upgraded to PRO to perform this action.");
    }
}
