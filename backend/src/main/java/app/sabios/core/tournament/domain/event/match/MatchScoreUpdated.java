package app.sabios.core.tournament.domain.event.match;

import app.sabios.core.tournament.domain.command.match.UpdateMatchScore;
import app.sabios.shared.ddd.DomainEvent;

public class MatchScoreUpdated extends DomainEvent<UpdateMatchScore> {

    public MatchScoreUpdated() {
        super();
    }

    public MatchScoreUpdated(UpdateMatchScore command) {
        super(command);
    }
}
