package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.ScoreGroupStandings;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.payload.GroupStandingPayload;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
 *
 * <p>Each prediction is scored in isolation: a single corrupt / un-deserializable
 * payload (legacy records exist in prod) is skipped and logged, never aborting
 * the whole pass. Mirrors {@link ScorePredictionsForMatchHandler}.
 */
@Component
public class ScoreGroupStandingsHandler implements CommandHandler<ScoreGroupStandings> {

    private static final Logger log = LoggerFactory.getLogger(ScoreGroupStandingsHandler.class);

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
    public ScoreGroupStandings.Result handle(ScoreGroupStandings command) {
        Map<String, GroupStandingPayload> standings = command.standings();
        if (standings == null || standings.isEmpty()) {
            return new ScoreGroupStandings.Result(0, 0);
        }
        Counters c = new Counters();
        scoreGroup(PredictionType.GROUP_WINNER, standings, c, (pred, s) ->
            scoringService.scoreGroupWinner(pred, s.firstTeamId(), s.secondTeamId()));
        scoreGroup(PredictionType.GROUP_THIRD, standings, c, (pred, s) ->
            s.thirdTeamId() == null ? null : scoringService.scoreGroupThird(pred, s.thirdTeamId()));
        return new ScoreGroupStandings.Result(c.scored, c.failed);
    }

    /**
     * Scores every prediction of {@code type} whose group key has standings in
     * the map. {@code score} returns the points, or {@code null} to skip without
     * counting as a failure (e.g. group_third with no 3rd team supplied).
     */
    private void scoreGroup(
        String type,
        Map<String, GroupStandingPayload> standings,
        Counters c,
        Scorer score
    ) {
        List<Prediction> picks = repository.findByType(type);
        for (Prediction pred : picks) {
            GroupStandingPayload standing = standings.get(pred.targetId());
            if (standing == null) continue;
            try {
                Integer points = score.score(pred, standing);
                if (points == null) continue;
                pred.markScored(points, clock);
                repository.save(pred);
                c.scored++;
            } catch (RuntimeException e) {
                c.failed++;
                log.error("[scoring] skipped {} prediction {} (league={}, group={}): {}",
                    type, pred.id(), pred.leagueId(), pred.targetId(), e.getMessage());
            }
        }
    }

    @FunctionalInterface
    private interface Scorer {
        Integer score(Prediction prediction, GroupStandingPayload standing);
    }

    private static final class Counters {
        int scored;
        int failed;
    }
}
