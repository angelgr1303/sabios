package app.sabios.core.league.domain.event;

import app.sabios.core.league.domain.command.CustomizeLeague;
import app.sabios.shared.ddd.DomainEvent;

public class LeagueCustomized extends DomainEvent<CustomizeLeague> {

    public LeagueCustomized() {
        super();
    }

    public LeagueCustomized(CustomizeLeague command) {
        super(command);
    }
}
