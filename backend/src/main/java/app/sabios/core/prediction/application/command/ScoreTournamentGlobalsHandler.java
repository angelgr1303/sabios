package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeaguesForCompetition;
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
 * <p>Competition-scoped: only leagues bound to the World Cup are touched. The
 * shared types (top_scorer, top_assister, semifinalists, final_score, …) also
 * exist in PD/CL leagues, whose truth is a DIFFERENT competition's — those are
 * scored by {@code ScoreClubSeasonGlobals} / {@code ResolveSeasonPrediction}.
 *
 * <p>Group and match-level bets are intentionally out of scope (scored by
 * {@code ScoreGroupStandings} and {@code ScorePredictionsForMatch}).
 */
@Component
public class ScoreTournamentGlobalsHandler implements CommandHandler<ScoreTournamentGlobals> {

    private static final Logger log = LoggerFactory.getLogger(ScoreTournamentGlobalsHandler.class);

    /** The competition {@code TournamentResultProvider} resolves ({@code findCurrent()} = WC). */
    private static final String WC_COMPETITION = "WC";

    private final PredictionRepository repository;
    private final ScoringService scoringService;
    private final TournamentResultProvider resultProvider;
    private final LeaguesForCompetition leaguesForCompetition;
    private final Clock clock;

    public ScoreTournamentGlobalsHandler(
        PredictionRepository repository,
        ScoringService scoringService,
        TournamentResultProvider resultProvider,
        LeaguesForCompetition leaguesForCompetition,
        Clock clock
    ) {
        this.repository = repository;
        this.scoringService = scoringService;
        this.resultProvider = resultProvider;
        this.leaguesForCompetition = leaguesForCompetition;
        this.clock = clock;
    }

    @Override
    public Object handle(ScoreTournamentGlobals command) {
        // Only WC-bound leagues (legacy leagues without a code count as WC). Club
        // leagues sharing a type must never be scored with the WC's truth.
        List<String> wcLeagueIds = leaguesForCompetition.leagueIdsFor(WC_COMPETITION);
        if (wcLeagueIds.isEmpty()) {
            return 0;
        }

        ResolvedTournamentResult r = resultProvider.resolve();
        int scored = 0;

        // --- Derived from matches --------------------------------------------------
        scored += scoreType(wcLeagueIds, PredictionType.TOURNAMENT_WINNER, r.winnerTeamId() != null,
            p -> scoringService.scoreTournamentWinner(p, r.winnerTeamId()));
        scored += scoreType(wcLeagueIds, PredictionType.FINAL_MATCHUP, r.finalists() != null,
            p -> scoringService.scoreFinalMatchup(p, r.finalists()));
        scored += scoreType(wcLeagueIds, PredictionType.SEMIFINALISTS, r.semifinalists() != null,
            p -> scoringService.scoreSemifinalists(p, r.semifinalists()));
        scored += scoreType(wcLeagueIds, PredictionType.FINAL_SCORE, r.finalHomeGoals() != null && r.finalAwayGoals() != null,
            p -> scoringService.scoreFinalScore(p, r.finalHomeGoals(), r.finalAwayGoals()));

        // --- Derived from players --------------------------------------------------
        scored += scoreType(wcLeagueIds, PredictionType.TOP_SCORER, r.topScorerPlayerId() != null,
            p -> scoringService.scoreTopScorer(p, r.topScorerPlayerId()));
        scored += scoreType(wcLeagueIds, PredictionType.TOP_SCORER_TEAM, r.topScorerTeamId() != null,
            p -> scoringService.scoreTopScorerTeam(p, r.topScorerTeamId()));
        scored += scoreType(wcLeagueIds, PredictionType.TOP_ASSISTER, r.topAssisterPlayerId() != null,
            p -> scoringService.scoreTopAssister(p, r.topAssisterPlayerId()));

        // --- Admin-entered jury awards --------------------------------------------
        scored += scoreType(wcLeagueIds, PredictionType.MVP, r.mvpPlayerId() != null,
            p -> scoringService.scoreMvp(p, r.mvpPlayerId()));
        scored += scoreType(wcLeagueIds, PredictionType.GOLDEN_GLOVE, r.goldenGlovePlayerId() != null,
            p -> scoringService.scoreGoldenGlove(p, r.goldenGlovePlayerId()));
        scored += scoreType(wcLeagueIds, PredictionType.SILVER_BALL, r.silverBallPlayerId() != null,
            p -> scoringService.scoreSilverBall(p, r.silverBallPlayerId()));
        scored += scoreType(wcLeagueIds, PredictionType.BEST_YOUNG_PLAYER, r.bestYoungPlayerId() != null,
            p -> scoringService.scoreBestYoungPlayer(p, r.bestYoungPlayerId()));
        scored += scoreType(wcLeagueIds, PredictionType.THIRD_PLACE, r.thirdPlaceTeamId() != null,
            p -> scoringService.scoreThirdPlace(p, r.thirdPlaceTeamId()));

        return scored;
    }

    /**
     * Scores every prediction of {@code type} in the WC-bound leagues using
     * {@code scorer}, but only if {@code truthAvailable}. WC globals carry a
     * null {@code targetId}. Each prediction is isolated: a single corrupt
     * payload is logged and skipped without aborting the rest. Returns the
     * number of predictions actually scored.
     */
    private int scoreType(List<String> leagueIds, String type, boolean truthAvailable,
                          ToIntFunction<Prediction> scorer) {
        if (!truthAvailable) {
            return 0;
        }
        List<Prediction> picks = repository.findByLeaguesAndTypeAndTarget(leagueIds, type, null);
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
