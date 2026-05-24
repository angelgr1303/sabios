package app.sabios.core.prediction.domain.event.reaction;

import app.sabios.core.prediction.domain.command.reaction.AddReaction;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published when a user reacts to (or changes their reaction on) a prediction.
 *
 * <p>Carries extra context (predictionOwnerId) so the push listener can
 * notify the prediction owner without a second DB lookup.
 */
public class ReactionAdded extends DomainEvent<AddReaction> {

    private final String predictionOwnerId;

    public ReactionAdded() {
        super();
        this.predictionOwnerId = null;
    }

    public ReactionAdded(AddReaction command, String predictionOwnerId) {
        super(command);
        this.predictionOwnerId = predictionOwnerId;
    }

    public String predictionOwnerId() {
        return predictionOwnerId;
    }
}
