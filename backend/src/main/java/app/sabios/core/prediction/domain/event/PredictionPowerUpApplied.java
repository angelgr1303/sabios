package app.sabios.core.prediction.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published when a prediction's payload is overwritten by a power-up
 * (sabotage / repick) — a privileged mutation that bypasses the normal lock but
 * still refuses to touch an already-scored pick. Carries who applied it so the
 * reveal can attribute the change.
 */
public class PredictionPowerUpApplied extends DomainEvent<Command> {

    private final String predictionId;
    private final String byUserId;

    public PredictionPowerUpApplied() {
        super();
        this.predictionId = null;
        this.byUserId = null;
    }

    public PredictionPowerUpApplied(String predictionId, String byUserId) {
        super();
        this.predictionId = predictionId;
        this.byUserId = byUserId;
    }

    public String predictionId() { return predictionId; }
    public String byUserId()     { return byUserId; }
}
