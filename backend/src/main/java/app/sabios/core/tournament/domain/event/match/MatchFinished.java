package app.sabios.core.tournament.domain.event.match;

import app.sabios.core.tournament.domain.command.match.FinishMatch;
import app.sabios.shared.ddd.DomainEvent;

public class MatchFinished extends DomainEvent<FinishMatch> {

    public MatchFinished() {
        super();
    }

    public MatchFinished(FinishMatch command) {
        super(command);
    }
}
