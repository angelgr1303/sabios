package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class LeagueRequiresProException extends DomainException {

    public LeagueRequiresProException(String leagueId) {
        super("LEAGUE_REQUIRES_PRO", "Esta acción requiere Liga PRO.");
    }
}
