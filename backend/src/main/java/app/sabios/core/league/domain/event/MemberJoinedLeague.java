package app.sabios.core.league.domain.event;

import app.sabios.core.league.domain.command.JoinLeague;
import app.sabios.shared.ddd.DomainEvent;

public class MemberJoinedLeague extends DomainEvent<JoinLeague> {

    public MemberJoinedLeague() {
        super();
    }

    public MemberJoinedLeague(JoinLeague command) {
        super(command);
    }
}
