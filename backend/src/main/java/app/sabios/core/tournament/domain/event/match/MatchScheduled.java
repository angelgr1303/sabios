package app.sabios.core.tournament.domain.event.match;

import app.sabios.core.tournament.domain.command.match.ScheduleMatch;
import app.sabios.shared.ddd.DomainEvent;

public class MatchScheduled extends DomainEvent<ScheduleMatch> {

    public MatchScheduled() {
        super();
    }

    public MatchScheduled(ScheduleMatch command) {
        super(command);
    }
}
