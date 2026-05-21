package app.sabios.core.prediction.domain.event;

import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.shared.ddd.DomainEvent;

public class PredictionPlaced extends DomainEvent<PlacePrediction> {

    public PredictionPlaced() {
        super();
    }

    public PredictionPlaced(PlacePrediction command) {
        super(command);
    }
}
