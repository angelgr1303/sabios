package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Flag a prediction as the user's joker (×2 points). PRO leagues only —
 * entitlement is checked at the controller / handler boundary.
 */
public record MarkJokerOnPrediction(String predictionId, String userId, String leagueId) implements Command {
}
