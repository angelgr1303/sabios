package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.scoring.ResolvedTournamentResult;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.application.scoring.TournamentResultProvider;
import app.sabios.core.prediction.domain.command.ScoreTournamentGlobals;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;
import java.util.function.ToIntFunction;

/**
 * Scores every tournament-wide (global) prediction from the current
 * tournament's {@link ResolvedTournamentResult}. Idempotent.
 *
 * <p>Objective outcomes (winner, finalists, semifinalists, final score, top
 * scorer / assister, top scorer's team) are derived from resolved matches and
 * players; jury awards (MVP, Golden Glove, Silver Ball, best young, third place)
 * come from the admin-entered {@code TournamentAward}. A type whose truth value
 * is not yet resolvable is skipped entirely — its predictions stay unscored
 * rather than being wrongly zeroed.
 *
 * <p>Group and match-level bets are intentionally out of scope (scored by
 * {@code ScoreGroupStandings} and {@code ScorePredictionsForMatch}).
 */
@Component
public class ScoreTournamentGlobalsHandler implements CommandHandler<ScoreTournamentGlobals> {

    private static final Logger log = LoggerFactory.getLogger(ScoreTournamentGlobalsHandler.class);

    private final PredictionRepository repository;
    private final ScoringService scoringService;
    private final TournamentResultProvider resultProvider;
    private final Clock clock;

    public ScoreTournamentGlobalsHandler(
        PredictionRepository repository,
        ScoringService scoringService,
        TournamentResultProvider resultProvider,
        Clock clock
    ) {
        this.repository = repository;
        this.scoringService = scoringService;
        this.resultProvider = resultProvider;
        this.clock = clock;
    }

    @Override
    public Object handle(ScoreTournamentGlobals command) {
        ResolvedTournamentResult r = resultProvider.resolve();
        int scored = 0;

        // --- Derived from matches --------------------------------------------------
        scored += scoreType(PredictionType.TOURNAMENT_WINNER, r.winnerTeamId() != null,
            p -> scoringService.scoreTournamentWinner(p, r.winnerTeamId()));
        scored += scoreType(PredictionType.FINAL_MATCHUP, r.finalists() != null,
            p -> scoringService.scoreFinalMatchup(p, r.finalists()));
        scored += scoreType(PredictionType.SEMIFINALISTS, r.semifinalists() != null,
            p -> scoringService.scoreSemifinalists(p, r.semifinalists()));
        scored += scoreType(PredictionType.FINAL_SCORE, r.finalHomeGoals() != null && r.finalAwayGoals() != null,
            p -> scoringService.scoreFinalScore(p, r.finalHomeGoals(), r.finalAwayGoals()));

        // --- Derived from players --------------------------------------------------
        scored += scoreType(PredictionType.TOP_SCORER, r.topScorerPlayerId() != null,
            p -> scoringService.scoreTopScorer(p, r.topScorerPlayerId()));
        scored += scoreType(PredictionType.TOP_SCORER_TEAM, r.topScorerTeamId() != null,
            p -> scoringService.scoreTopScorerTeam(p, r.topScorerTeamId()));
        scored += scoreType(PredictionType.TOP_ASSISTER, r.topAssisterPlayerId() != null,
            p -> scoringService.scoreTopAssister(p, r.topAssisterPlayerId()));

        // --- Admin-entered jury awards --------------------------------------------
        scored += scoreType(PredictionType.MVP, r.mvpPlayerId() != null,
            p -> scoringService.scoreMvp(p, r.mvpPlayerId()));
        scored += scoreType(PredictionType.GOLDEN_GLOVE, r.goldenGlovePlayerId() != null,
            p -> scoringService.scoreGoldenGlove(p, r.goldenGlovePlayerId()));
        scored += scoreType(PredictionType.SILVER_BALL, r.silverBallPlayerId() != null,
            p -> scoringService.scoreSilverBall(p, r.silverBallPlayerId()));
        scored += scoreType(PredictionType.BEST_YOUNG_PLAYER, r.bestYoungPlayerId() != null,
            p -> scoringService.scoreBestYoungPlayer(p, r.bestYoungPlayerId()));
        scored += scoreType(PredictionType.THIRD_PLACE, r.thirdPlaceTeamId() != null,
            p -> scoringService.scoreThirdPlace(p, r.thirdPlaceTeamId()));

        return scored;
    }

    /**
     * Scores every prediction of {@code type} using {@code scorer}, but only if
     * {@code truthAvailable}. Each prediction is isolated: a single corrupt
     * payload is logged and skipped without aborting the rest. Returns the
     * number of predictions actually scored.
     */
    private int scoreType(String type, boolean truthAvailable, ToIntFunction<Prediction> scorer) {
        if (!truthAvailable) {
            return 0;
        }
        List<Prediction> picks = repository.findByType(type);
        int scored = 0;
        for (Prediction pred : picks) {
            try {
                int points = scorer.applyAsInt(pred);
                pred.markScored(points, clock);
                repository.save(pred);
                scored++;
            } catch (RuntimeException e) {
                log.error("[scoring] skipped global prediction {} (type={}, league={}): {}",
                    pred.id(), type, pred.leagueId(), e.getMessage());
            }
        }
        return scored;
    }
}
