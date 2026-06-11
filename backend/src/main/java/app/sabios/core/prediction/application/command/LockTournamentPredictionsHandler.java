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

    public LockTournamentPredictionsHandler(PredictionRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    /**
     * Every tournament-wide prediction type — i.e. everything that is NOT
     * tied to a specific match ({@code match_exact} / {@code match_mvp} /
     * {@code match_cards} / {@code match_scorer}, which lock per-match at their
     * own kickoff). Kept in sync with {@link PredictionType}.
     */
    private static final List<String> TOURNAMENT_TYPES = List.of(
        PredictionType.TOURNAMENT_WINNER, PredictionType.TOP_SCORER, PredictionType.TOP_SCORER_TEAM,
        PredictionType.MVP, PredictionType.GOLDEN_GLOVE, PredictionType.BEST_YOUNG_PLAYER, PredictionType.TOP_ASSISTER,
        PredictionType.FINAL_MATCHUP, PredictionType.SEMIFINALISTS,
        PredictionType.THIRD_PLACE, PredictionType.SILVER_BALL, PredictionType.FINAL_SCORE
    );

    @Override
    public Object handle(LockTournamentPredictions command) {
        int locked = 0;
        for (String type : TOURNAMENT_TYPES) {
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
            prediction.lock(clock);
            repository.save(prediction);
            newlyLocked++;
        }
        return newlyLocked;
    }
}
