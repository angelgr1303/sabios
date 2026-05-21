package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Thrown when an action is attempted on a non-Platinum league that requires
 * the highest tier (e.g. editing scoring rules, applying matchday multipliers).
 */
public class LeagueRequiresPlatinumException extends DomainException {

    public LeagueRequiresPlatinumException(String leagueId) {
        super("LEAGUE_REQUIRES_PLATINUM",
            "League " + leagueId + " must be upgraded to PLATINUM to perform this action.");
    }
}
