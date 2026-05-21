package app.sabios.core.league.domain.event;

import app.sabios.core.league.domain.command.KickMember;
import app.sabios.shared.ddd.DomainEvent;

public class MemberKickedFromLeague extends DomainEvent<KickMember> {

    public MemberKickedFromLeague() {
        super();
    }

    public MemberKickedFromLeague(KickMember command) {
        super(command);
    }
}
