package app.sabios.core.prediction.domain.command.reaction;

import app.sabios.shared.ddd.Command;

/**
 * Remove the authenticated user's reaction from a prediction.
 *
 * @param predictionId the prediction to remove the reaction from
 * @param userId       the reactor (authenticated user)
 */
public record RemoveReaction(
    String predictionId,
    String userId
) implements Command {
}
