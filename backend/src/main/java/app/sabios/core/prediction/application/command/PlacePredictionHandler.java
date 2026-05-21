package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpdatePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Upsert handler. Loads any existing prediction in the
 * {@code (userId, leagueId, type, targetId)} slot — if found, applies an
 * {@link UpdatePrediction} (which respects the lock); otherwise creates a
 * brand-new aggregate.
 */
@Component
public class PlacePredictionHandler implements CommandHandler<PlacePrediction> {

    private final PredictionRepository repository;

    public PlacePredictionHandler(PredictionRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(PlacePrediction command) {
        Optional<Prediction> existing = repository.findByUserLeagueTypeTarget(
            command.userId(), command.leagueId(), command.type(), command.targetId()
        );
        if (existing.isPresent()) {
            Prediction prediction = existing.get();
            prediction.updatePayload(new UpdatePrediction(prediction.id(), command.payloadJson(), command.isJoker()));
            repository.save(prediction);
            return prediction.id();
        }
        Prediction prediction = new Prediction(command);
        repository.save(prediction);
        return prediction.id();
    }
}
