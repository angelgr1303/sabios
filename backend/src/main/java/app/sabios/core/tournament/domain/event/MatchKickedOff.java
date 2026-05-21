package app.sabios.core.tournament.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Forward-declaration placeholder for the canonical {@code MatchKickedOff}
 * domain event owned by the tournament bounded context (built by another
 * agent). Only the fields used by the prediction listeners are exposed.
 *
 * <p>Extends {@link DomainEvent} so it can be republished via
 * {@code SpringEvent} like every other domain event. At merge time the
 * leader replaces this with the canonical class.
 */
public class MatchKickedOff extends DomainEvent<Command> {

    private final String matchId;

    public MatchKickedOff() {
        super();
        this.matchId = null;
    }

    public MatchKickedOff(String matchId) {
        super();
        this.matchId = matchId;
    }

    public String matchId() {
        return matchId;
    }
}
