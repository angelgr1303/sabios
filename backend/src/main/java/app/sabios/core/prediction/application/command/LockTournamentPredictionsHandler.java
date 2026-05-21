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
 * Locks tournament-wide predictions for every user across every league.
 * Triggered at kickoff of the first match. Idempotent.
 *
 * <p>Covered types:
 * <ul>
 *   <li>{@code group_winner} / {@code group_third}</li>
 *   <li>{@code tournament_winner} / {@code top_scorer} / {@code top_scorer_team}</li>
 *   <li>{@code mvp} / {@code golden_glove} / {@code revelation_team} / {@code top_assister}</li>
 *   <li>{@code final_matchup} / {@code semifinalists} / {@code first_eliminated}</li>
 *   <li>{@code total_tournament_goals} / {@code final_score}</li>
 * </ul>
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
        locked += lockAllOfType(PredictionType.FINAL_MATCHUP);
        locked += lockAllOfType(PredictionType.TOP_SCORER_TEAM);
        locked += lockAllOfType(PredictionType.SEMIFINALISTS);
        locked += lockAllOfType(PredictionType.FIRST_ELIMINATED);
        locked += lockAllOfType(PredictionType.TOTAL_TOURNAMENT_GOALS);
        locked += lockAllOfType(PredictionType.FINAL_SCORE);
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
