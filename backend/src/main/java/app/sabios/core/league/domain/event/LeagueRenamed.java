package app.sabios.core.league.domain.event;

import app.sabios.core.league.domain.command.RenameLeague;
import app.sabios.shared.ddd.DomainEvent;

public class LeagueRenamed extends DomainEvent<RenameLeague> {

    public LeagueRenamed() {
        super();
    }

    public LeagueRenamed(RenameLeague command) {
        super(command);
    }
}
