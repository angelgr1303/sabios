package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when an owner tries to change a pre-start-only setting (currently the
 * season splits / tramos) after the competition has already kicked off. Mirrors
 * the pre-start config gate used elsewhere: tramos are frozen once the season
 * begins so the leaderboards stay consistent. Maps to 409 CONFLICT.
 */
public class SeasonAlreadyStartedException extends DomainException {

    public SeasonAlreadyStartedException(String leagueId) {
        super("SEASON_ALREADY_STARTED",
            "La temporada ya ha comenzado: los tramos no se pueden modificar.");
    }
}
