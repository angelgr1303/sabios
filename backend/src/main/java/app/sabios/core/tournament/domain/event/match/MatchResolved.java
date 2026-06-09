package app.sabios.core.tournament.domain.event.match;

import app.sabios.core.tournament.domain.command.match.ResolveMatchData;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when an admin attaches post-match data (cards / MOTM / goalscorers)
 * to a finished match. Prediction scoring listens for this to (re)score the
 * match-level PLATINUM predictions that depend on admin-resolved data.
 */
public class MatchResolved extends DomainEvent<ResolveMatchData> {

    public MatchResolved() {
        super();
    }

    public MatchResolved(ResolveMatchData command) {
        super(command);
    }
}
