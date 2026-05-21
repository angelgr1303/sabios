package app.sabios.core.prediction.domain.model;

import app.sabios.shared.ddd.DomainException;

/**
 * Thrown when a user tries to mutate a prediction whose lock deadline has
 * passed (e.g. updating an exact-score pick after kickoff).
 */
public class PredictionLockedException extends DomainException {

    public PredictionLockedException(String predictionId) {
        super("PREDICTION_LOCKED", "Prediction is locked and cannot be modified: " + predictionId);
    }
}
