package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.ScoreTournamentPredictions;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.payload.GroupStandingPayload;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;
import java.util.Map;

/**
 * Scores tournament-wide predictions: tournament winner, top scorer, and
 * group winners (one per group key in the command). Idempotent.
 */
@Component
public class ScoreTournamentPredictionsHandler implements CommandHandler<ScoreTournamentPredictions> {

    private final PredictionRepository repository;
    private final ScoringService scoringService;
    private final Clock clock;

    public ScoreTournamentPredictionsHandler(
        PredictionRepository repository,
        ScoringService scoringService,
        Clock clock
    ) {
        this.repository = repository;
        this.scoringService = scoringService;
        this.clock = clock;
    }

    @Override
    public Object handle(ScoreTournamentPredictions command) {
        int total = 0;
        total += scoreTournamentWinners(command.tournamentWinnerTeamId());
        total += scoreTopScorers(command.topScorerPlayerId());
        if (command.groupStandings() != null) {
            total += scoreGroupWinners(command.groupStandings());
        }
        if (command.thirdPlaceTeamId() != null) {
            total += scoreThirdPlace(command.thirdPlaceTeamId());
        }
        if (command.silverBallPlayerId() != null) {
            total += scoreSilverBall(command.silverBallPlayerId());
        }
        if (command.bestYoungPlayerId() != null) {
            total += scoreBestYoungPlayer(command.bestYoungPlayerId());
        }
        // TODO: season resolution + scoring computation for the club competition
        //       league_* globals (winner / runner-up / third / europa / conference /
        //       relegation / table). Resolution happens at season end (out of scope);
        //       only the rule keys + defaults are registered today.
        return total;
    }

    private int scoreTournamentWinners(String winnerTeamId) {
        List<Prediction> picks = repository.findByType(PredictionType.TOURNAMENT_WINNER);
        for (Prediction pred : picks) {
            int points = scoringService.scoreTournamentWinner(pred, winnerTeamId);
            pred.markScored(points, clock);
            repository.save(pred);
        }
        return picks.size();
    }

    private int scoreTopScorers(String topScorerPlayerId) {
        List<Prediction> picks = repository.findByType(PredictionType.TOP_SCORER);
        for (Prediction pred : picks) {
            int points = scoringService.scoreTopScorer(pred, topScorerPlayerId);
            pred.markScored(points, clock);
            repository.save(pred);
        }
        return picks.size();
    }

    private int scoreGroupWinners(Map<String, GroupStandingPayload> standings) {
        List<Prediction> picks = repository.findByType(PredictionType.GROUP_WINNER);
        int scored = 0;
        for (Prediction pred : picks) {
            GroupStandingPayload standing = standings.get(pred.targetId());
            if (standing == null) continue;
            int points = scoringService.scoreGroupWinner(pred, standing.firstTeamId(), standing.secondTeamId());
            pred.markScored(points, clock);
            repository.save(pred);
            scored++;
        }
        return scored;
    }

    private int scoreThirdPlace(String thirdPlaceTeamId) {
        List<Prediction> picks = repository.findByType(PredictionType.THIRD_PLACE);
        for (Prediction pred : picks) {
            int points = scoringService.scoreThirdPlace(pred, thirdPlaceTeamId);
            pred.markScored(points, clock);
            repository.save(pred);
        }
        return picks.size();
    }

    private int scoreSilverBall(String silverBallPlayerId) {
        List<Prediction> picks = repository.findByType(PredictionType.SILVER_BALL);
        for (Prediction pred : picks) {
            int points = scoringService.scoreSilverBall(pred, silverBallPlayerId);
            pred.markScored(points, clock);
            repository.save(pred);
        }
        return picks.size();
    }

    private int scoreBestYoungPlayer(String bestYoungPlayerId) {
        List<Prediction> picks = repository.findByType(PredictionType.BEST_YOUNG_PLAYER);
        for (Prediction pred : picks) {
            int points = scoringService.scoreBestYoungPlayer(pred, bestYoungPlayerId);
            pred.markScored(points, clock);
            repository.save(pred);
        }
        return picks.size();
    }
}
