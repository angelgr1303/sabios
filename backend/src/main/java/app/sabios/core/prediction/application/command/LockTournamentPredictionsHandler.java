package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeagueReopenState;
import app.sabios.core.prediction.application.ReopenScopeTypes;
import app.sabios.core.prediction.domain.command.LockTournamentPredictions;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;

/**
 * Locks tournament-wide predictions for every user across every league.
 * Triggered at kickoff of the first match. Idempotent.
 *
 * <p>Per-group bets ({@code group_winner} / {@code group_third}) are NOT covered
 * here — they close per-group with that group's first fixture, via
 * {@link app.sabios.core.prediction.domain.command.LockGroupPredictionsForMatch}.</p>
 *
 * <p>Covered types:
 * <ul>
 *   <li>{@code tournament_winner} / {@code top_scorer} / {@code top_scorer_team}</li>
 *   <li>{@code mvp} / {@code golden_glove} / {@code best_young_player} / {@code top_assister}</li>
 *   <li>{@code final_matchup} / {@code semifinalists}</li>
 *   <li>{@code third_place} / {@code silver_ball} / {@code final_score}</li>
 * </ul>
 */
@Component
public class LockTournamentPredictionsHandler implements CommandHandler<LockTournamentPredictions> {

    private final PredictionRepository repository;
    private final Clock clock;
    private final LeagueReopenState reopenState;

    public LockTournamentPredictionsHandler(
        PredictionRepository repository,
        Clock clock,
        LeagueReopenState reopenState
    ) {
        this.repository = repository;
        this.clock = clock;
        this.reopenState = reopenState;
    }

    @Override
    public Object handle(LockTournamentPredictions command) {
        int locked = 0;
        for (String type : ReopenScopeTypes.GLOBAL_TYPES) {
            locked += lockAllOfType(type);
        }
        return locked;
    }

    private int lockAllOfType(String type) {
        int newlyLocked = 0;
        List<Prediction> predictions = repository.findByType(type);
        for (Prediction prediction : predictions) {
            // Skip already-locked rows so re-firing this command (every match
            // kickoff) doesn't issue redundant writes.
            if (prediction.isLocked()) {
                continue;
            }
            // SAFETY: skip ONLY leagues whose owner has explicitly reopened the
            // globals scope — every other league still locks normally. With the
            // flag false (the default) this never skips, so behavior is
            // unchanged from before the reopen feature.
            if (reopenState.globalsReopened(prediction.leagueId())) {
                continue;
            }
            prediction.lock(clock);
            repository.save(prediction);
            newlyLocked++;
        }
        return newlyLocked;
    }
}
