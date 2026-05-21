package app.sabios.core.tournament.domain.event.match;

import app.sabios.core.tournament.domain.command.match.UpdateMatchScore;
import app.sabios.shared.ddd.DomainEvent;

public class MatchKickedOff extends DomainEvent<UpdateMatchScore> {

    public MatchKickedOff() {
        super();
    }

    public MatchKickedOff(UpdateMatchScore command) {
        super(command);
    }
}
