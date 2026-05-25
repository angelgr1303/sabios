package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

public class LeagueNameTooShortException extends DomainException {

    public LeagueNameTooShortException(String name) {
        super("LEAGUE_NAME_INVALID",
            "El nombre de la liga debe tener entre 3 y 30 caracteres.");
    }
}
