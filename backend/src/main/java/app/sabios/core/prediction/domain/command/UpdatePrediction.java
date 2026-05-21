package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Internal payload-update command used by the aggregate's {@code updatePayload}
 * mutator. Not exposed via HTTP — {@link PlacePrediction} is the upsert entry
 * point.
 */
public record UpdatePrediction(String id, String payloadJson, boolean isJoker) implements Command {
}
