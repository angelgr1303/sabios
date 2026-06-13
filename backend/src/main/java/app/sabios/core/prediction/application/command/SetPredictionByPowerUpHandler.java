package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.SetPredictionByPowerUp;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Applies a power-up payload override to a single prediction. Load → mutate →
 * save; the aggregate's {@code applyPowerUpOverride} enforces the
 * not-yet-scored guard while allowing the locked edit.
 */
@Component
public class SetPredictionByPowerUpHandler implements CommandHandler<SetPredictionByPowerUp> {

    private final PredictionRepository repository;

    public SetPredictionByPowerUpHandler(PredictionRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(SetPredictionByPowerUp command) {
        Prediction prediction = repository.find(command.predictionId());
        prediction.applyPowerUpOverride(command.newPayloadJson(), command.byUserId());
        repository.save(prediction);
        return Map.of("success", true);
    }
}
