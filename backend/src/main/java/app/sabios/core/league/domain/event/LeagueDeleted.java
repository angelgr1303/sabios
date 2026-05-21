package app.sabios.core.league.domain.event;

import app.sabios.core.league.domain.command.DeleteLeague;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Raised after a league has been deleted by its owner. Cross-context
 * listeners react to wipe their per-league rows.
 */
public class LeagueDeleted extends DomainEvent<DeleteLeague> {

    public LeagueDeleted() {
        super();
    }

    public LeagueDeleted(DeleteLeague command) {
        super(command);
    }

    public String leagueId() {
        return command() != null ? command().id() : null;
    }
}
