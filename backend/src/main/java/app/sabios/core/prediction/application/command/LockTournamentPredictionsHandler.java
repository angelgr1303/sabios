package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.LockTournamentPredictions;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;

/**
 * Locks tournament-wide predictions ({@code group_winner},
 * {@code tournament_winner}, {@code top_scorer}) for every user across every
 * league. Idempotent.
 */
@Component
public class LockTournamentPredictionsHandler implements CommandHandler<LockTournamentPredictions> {

    private final PredictionRepository repository;
    private final Clock clock;

    public LockTournamentPredictionsHandler(PredictionRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Override
    public Object handle(LockTournamentPredictions command) {
        int locked = 0;
        locked += lockAllOfType(PredictionType.GROUP_WINNER);
        locked += lockAllOfType(PredictionType.TOURNAMENT_WINNER);
        locked += lockAllOfType(PredictionType.TOP_SCORER);
        return locked;
    }

    private int lockAllOfType(String type) {
        List<Prediction> predictions = repository.findByType(type);
        for (Prediction prediction : predictions) {
            prediction.lock(clock);
            repository.save(prediction);
        }
        return predictions.size();
    }
}
