package app.sabios.core.prediction.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published when an individual prediction is locked. The triggering command
 * is not tracked on the event (locks happen from multiple pathways: per-match
 * kickoff sweep, tournament-wide sweep, etc.). Carries the prediction id so
 * projection / audit listeners can react.
 */
public class PredictionLocked extends DomainEvent<Command> {

    private final String predictionId;

    public PredictionLocked() {
        super();
        this.predictionId = null;
    }

    public PredictionLocked(String predictionId) {
        super();
        this.predictionId = predictionId;
    }

    public String predictionId() {
        return predictionId;
    }
}
