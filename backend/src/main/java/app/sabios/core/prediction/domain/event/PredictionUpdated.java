package app.sabios.core.prediction.domain.event;

import app.sabios.core.prediction.domain.command.UpdatePrediction;
import app.sabios.shared.ddd.DomainEvent;

public class PredictionUpdated extends DomainEvent<UpdatePrediction> {

    public PredictionUpdated() {
        super();
    }

    public PredictionUpdated(UpdatePrediction command) {
        super(command);
    }
}
