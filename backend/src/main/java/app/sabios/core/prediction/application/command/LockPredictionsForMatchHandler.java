package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.LockPredictionsForMatch;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;

/**
 * Locks every match-tied prediction ({@code match_exact}, {@code match_mvp})
 * for the given match. Idempotent — predictions already locked are no-ops.
 */
@Component
public class LockPredictionsForMatchHandler implements CommandHandler<LockPredictionsForMatch> {

    private final PredictionRepository repository;
    private final Clock clock;

    public LockPredictionsForMatchHandler(PredictionRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Override
    public Object handle(LockPredictionsForMatch command) {
        List<Prediction> predictions = repository.findByMatchIdAcrossLeagues(command.matchId());
        for (Prediction prediction : predictions) {
            prediction.lock(clock);
            repository.save(prediction);
        }
        return predictions.size();
    }
}
