package app.sabios.core.league.domain.event;

import app.sabios.core.league.domain.command.LeaveLeague;
import app.sabios.shared.ddd.DomainEvent;

public class MemberLeftLeague extends DomainEvent<LeaveLeague> {

    public MemberLeftLeague() {
        super();
    }

    public MemberLeftLeague(LeaveLeague command) {
        super(command);
    }
}
