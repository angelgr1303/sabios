package app.sabios.core.prediction.domain.command.reaction;

import app.sabios.shared.ddd.Command;

/**
 * Add or update a reaction on a prediction.
 *
 * @param id           aggregate id (used only when creating)
 * @param predictionId the prediction being reacted to
 * @param userId       the reactor (authenticated user)
 * @param leagueId     league scope
 * @param targetId     match id (for grouping reactions by match)
 * @param emoji        the emoji character(s)
 */
public record AddReaction(
    String id,
    String predictionId,
    String userId,
    String leagueId,
    String targetId,
    String emoji
) implements Command {
}
