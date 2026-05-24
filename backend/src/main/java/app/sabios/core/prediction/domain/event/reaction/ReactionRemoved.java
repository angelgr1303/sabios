package app.sabios.core.prediction.domain.event.reaction;

import app.sabios.core.prediction.domain.command.reaction.RemoveReaction;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published when a user removes their reaction from a prediction.
 */
public class ReactionRemoved extends DomainEvent<RemoveReaction> {

    public ReactionRemoved() {
        super();
    }

    public ReactionRemoved(RemoveReaction command) {
        super(command);
    }
}
