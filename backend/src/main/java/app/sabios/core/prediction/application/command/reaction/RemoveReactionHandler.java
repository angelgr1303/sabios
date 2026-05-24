package app.sabios.core.prediction.application.command.reaction;

import app.sabios.core.prediction.domain.command.reaction.RemoveReaction;
import app.sabios.core.prediction.domain.event.reaction.ReactionRemoved;
import app.sabios.core.prediction.domain.model.reaction.Reaction;
import app.sabios.core.prediction.domain.model.reaction.ReactionRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Removes the user's reaction from a prediction.
 */
@Component
public class RemoveReactionHandler implements CommandHandler<RemoveReaction> {

    private final ReactionRepository reactionRepository;

    public RemoveReactionHandler(ReactionRepository reactionRepository) {
        this.reactionRepository = reactionRepository;
    }

    @Override
    public Object handle(RemoveReaction command) {
        Reaction reaction = reactionRepository.findByPredictionAndUser(
            command.predictionId(), command.userId()
        ).orElse(null);

        if (reaction == null) {
            // Idempotent: no reaction to remove.
            return null;
        }

        reactionRepository.remove(reaction);
        DomainEventPublisher.publish(new ReactionRemoved(command));
        return null;
    }
}
