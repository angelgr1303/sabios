package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.scoring.MatchSnapshot;
import app.sabios.core.prediction.application.scoring.MatchSnapshotProvider;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.RecomputeAllForLeague;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;

/**
 * Manual rescue: recompute {@code match_exact} points across a whole league.
 *
 * <p>Tournament-wide types ({@code tournament_winner}, {@code top_scorer},
 * {@code group_winner}) require external truth values not present in
 * {@link RecomputeAllForLeague}; they are skipped here. Call
 * {@link ScoreTournamentGlobalsHandler} (globals) or {@code ScoreGroupStandings}
 * (groups) separately when those need re-scoring.
 *
 * <p>Skips predictions whose match snapshot is unavailable (e.g. not yet
 * finished).
 */
@Component
public class RecomputeAllForLeagueHandler implements CommandHandler<RecomputeAllForLeague> {

    private final PredictionRepository repository;
    private final ScoringService scoringService;
    private final MatchSnapshotProvider matchSnapshotProvider;
    private final Clock clock;

    public RecomputeAllForLeagueHandler(
        PredictionRepository repository,
        ScoringService scoringService,
        MatchSnapshotProvider matchSnapshotProvider,
        Clock clock
    ) {
        this.repository = repository;
        this.scoringService = scoringService;
        this.matchSnapshotProvider = matchSnapshotProvider;
        this.clock = clock;
    }

    @Override
    public Object handle(RecomputeAllForLeague command) {
        List<Prediction> all = repository.findByLeague(command.leagueId());
        int recomputed = 0;
        for (Prediction pred : all) {
            if (!pred.type().isMatchExact()) continue;
            MatchSnapshot snapshot;
            try {
                snapshot = matchSnapshotProvider.find(pred.targetId());
            } catch (RuntimeException ignored) {
                continue;
            }
            if (snapshot == null) continue;
            int points = scoringService.scoreMatchExact(pred, snapshot);
            pred.markScored(points, clock);
            repository.save(pred);
            recomputed++;
        }
        return recomputed;
    }
}
