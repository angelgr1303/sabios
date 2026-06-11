package app.sabios.core.prediction.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published when a previously locked prediction is re-opened (its
 * {@code lockedAt} cleared) because a league owner explicitly reopened a scope.
 * Carries the prediction id so projection / audit listeners can react. The
 * symmetric counterpart of {@link PredictionLocked}.
 */
public class PredictionUnlocked extends DomainEvent<Command> {

    private final String predictionId;

    public PredictionUnlocked() {
        super();
        this.predictionId = null;
    }

    public PredictionUnlocked(String predictionId) {
        super();
        this.predictionId = predictionId;
    }

    public String predictionId() {
        return predictionId;
    }
}
