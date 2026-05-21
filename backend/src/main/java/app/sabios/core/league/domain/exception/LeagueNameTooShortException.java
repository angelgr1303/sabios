package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class LeagueNameTooShortException extends DomainException {

    public LeagueNameTooShortException(String name) {
        super("LEAGUE_NAME_INVALID",
            "League name must be 3-30 characters: \"" + name + "\".");
    }
}
