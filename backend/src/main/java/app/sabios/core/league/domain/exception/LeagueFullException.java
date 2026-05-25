package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class LeagueFullException extends DomainException {

    public LeagueFullException(String leagueId, int maxMembers) {
        super("LEAGUE_FULL",
            "La liga está llena (máximo " + maxMembers + " miembros).");
    }
}
