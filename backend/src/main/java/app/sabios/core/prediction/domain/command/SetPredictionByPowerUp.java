package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Overwrite a prediction's payload through a paid power-up (sabotage / repick).
 * Dispatched by the power-up context's AFTER_COMMIT listener — keeps the
 * prediction mutation inside the prediction bounded context. Bypasses the normal
 * lock but not the scored guard (enforced in the aggregate).
 */
public record SetPredictionByPowerUp(
    String predictionId,
    String newPayloadJson,
    String byUserId
) implements Command {
}
