package app.sabios.core.tournament.domain.event.match;

import app.sabios.core.tournament.domain.command.match.PostponeMatch;
import app.sabios.shared.ddd.DomainEvent;

public class MatchPostponed extends DomainEvent<PostponeMatch> {

    public MatchPostponed() {
        super();
    }

    public MatchPostponed(PostponeMatch command) {
        super(command);
    }
}
