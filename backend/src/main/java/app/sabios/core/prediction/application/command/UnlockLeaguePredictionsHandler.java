package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.ReopenScopeTypes;
import app.sabios.core.prediction.domain.command.UnlockLeaguePredictions;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Clears {@code lockedAt} on a single league's predictions for a reopen scope,
 * so they become editable again. Fired when an owner reopens that scope.
 *
 * <p>Scoped strictly to {@code command.leagueId()} — no other league's rows are
 * read or written. Idempotent: {@link Prediction#unlock()} no-ops on rows that
 * are already unlocked.</p>
 */
@Component
public class UnlockLeaguePredictionsHandler implements CommandHandler<UnlockLeaguePredictions> {

    private final PredictionRepository repository;

    public UnlockLeaguePredictionsHandler(PredictionRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(UnlockLeaguePredictions command) {
        List<String> types = ReopenScopeTypes.forScope(command.scope());
        int unlocked = 0;
        for (Prediction prediction : repository.findByLeagueAndTypes(command.leagueId(), types)) {
            if (!prediction.isLocked()) {
                continue;
            }
            prediction.unlock();
            repository.save(prediction);
            unlocked++;
        }
        return unlocked;
    }
}
