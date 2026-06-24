package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.ScoreGroupStandings;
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
 * Scores the per-group bets from admin-entered standings: {@code group_winner}
 * (1st + 2nd of the group) and {@code group_third} (3rd, PRO/PLATINUM only).
 *
 * <p>Scoped to the group bets on purpose — unlike {@link ScoreTournamentPredictionsHandler}
 * it never touches the tournament-wide globals (winner / top scorer / …), so an
 * admin can resolve group B the moment it ends without prematurely marking the
 * end-of-tournament props as scored. Idempotent: {@code markScored} is a no-op
 * when the point total is unchanged.
 */
@Component
public class ScoreGroupStandingsHandler implements CommandHandler<ScoreGroupStandings> {

    private final PredictionRepository repository;
    private final ScoringService scoringService;
    private final Clock clock;

    public ScoreGroupStandingsHandler(
        PredictionRepository repository,
        ScoringService scoringService,
        Clock clock
    ) {
        this.repository = repository;
        this.scoringService = scoringService;
        this.clock = clock;
    }

    @Override
    public Object handle(ScoreGroupStandings command) {
        Map<String, GroupStandingPayload> standings = command.standings();
        if (standings == null || standings.isEmpty()) {
            return 0;
        }
        return scoreGroupWinners(standings) + scoreGroupThirds(standings);
    }

    /** Scores the 1st + 2nd bet for every group present in the map. */
    private int scoreGroupWinners(Map<String, GroupStandingPayload> standings) {
        List<Prediction> picks = repository.findByType(PredictionType.GROUP_WINNER);
        int scored = 0;
        for (Prediction pred : picks) {
            GroupStandingPayload standing = standings.get(pred.targetId());
            if (standing == null) continue;
            int points = scoringService.scoreGroupWinner(
                pred, standing.firstTeamId(), standing.secondTeamId());
            pred.markScored(points, clock);
            repository.save(pred);
            scored++;
        }
        return scored;
    }

    /** Scores the 3rd-place bet for groups whose 3rd team was supplied. */
    private int scoreGroupThirds(Map<String, GroupStandingPayload> standings) {
        List<Prediction> picks = repository.findByType(PredictionType.GROUP_THIRD);
        int scored = 0;
        for (Prediction pred : picks) {
            GroupStandingPayload standing = standings.get(pred.targetId());
            if (standing == null || standing.thirdTeamId() == null) continue;
            int points = scoringService.scoreGroupThird(pred, standing.thirdTeamId());
            pred.markScored(points, clock);
            repository.save(pred);
            scored++;
        }
        return scored;
    }
}
