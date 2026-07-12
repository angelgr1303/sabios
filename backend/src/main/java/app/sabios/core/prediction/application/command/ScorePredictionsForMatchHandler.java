package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.scoring.MatchSnapshot;
import app.sabios.core.prediction.application.scoring.MatchSnapshotProvider;
import app.sabios.core.prediction.application.scoring.MatchdayCompletion;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.ScorePredictionsForMatch;
import app.sabios.core.prediction.domain.event.MatchdayScored;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainEventPublisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;
import java.util.Optional;

/**
 * Scores every {@code match_exact} prediction targeting the given match.
 *
 * <p>Loads the match snapshot from the
 * {@link MatchSnapshotProvider port} — the tournament context owns the real
 * adapter; this worktree ships a default stub bean so tests can wire in a
 * fake. Idempotent thanks to {@code Prediction#markScored}.
 */
@Component
public class ScorePredictionsForMatchHandler implements CommandHandler<ScorePredictionsForMatch> {

    private static final Logger log = LoggerFactory.getLogger(ScorePredictionsForMatchHandler.class);

    private final PredictionRepository repository;
    private final ScoringService scoringService;
    private final MatchSnapshotProvider matchSnapshotProvider;
    private final MatchdayCompletion matchdayCompletion;
    private final Clock clock;

    public ScorePredictionsForMatchHandler(
        PredictionRepository repository,
        ScoringService scoringService,
        MatchSnapshotProvider matchSnapshotProvider,
        MatchdayCompletion matchdayCompletion,
        Clock clock
    ) {
        this.repository = repository;
        this.scoringService = scoringService;
        this.matchSnapshotProvider = matchSnapshotProvider;
        this.matchdayCompletion = matchdayCompletion;
        this.clock = clock;
    }

    @Override
    public Object handle(ScorePredictionsForMatch command) {
        MatchSnapshot snapshot = matchSnapshotProvider.find(command.matchId());
        List<Prediction> predictions = repository.findByMatchIdAcrossLeagues(command.matchId());
        int totalScored = 0;
        int failed = 0;
        for (Prediction prediction : predictions) {
            // Per-prediction isolation: one malformed/poison payload must never abort
            // the whole match's scoring batch across all leagues (incident v0.1.44 —
            // memory scoring-poison-payload-v0144). Each prediction self-heals on the
            // next scoring pass; markScored is idempotent.
            try {
                if (prediction.type().isMatchExact()) {
                    int points = scoringService.scoreMatchExact(prediction, snapshot);
                    prediction.markScored(points, clock);
                    repository.save(prediction);
                    totalScored++;
                } else if (prediction.type().isMatchCards() && snapshot.totalCards() != null) {
                    int points = scoringService.scoreMatchCards(prediction, snapshot.totalCards());
                    prediction.markScored(points, clock);
                    repository.save(prediction);
                    totalScored++;
                } else if (prediction.type().isMatchMvp() && snapshot.motmPlayerId() != null) {
                    int points = scoringService.scoreMatchMvp(prediction, snapshot.motmPlayerId());
                    prediction.markScored(points, clock);
                    repository.save(prediction);
                    totalScored++;
                } else if (prediction.type().isMatchScorer() && snapshot.scorerPlayerIds() != null) {
                    int points = scoringService.scoreMatchScorer(prediction, snapshot.scorerPlayerIds());
                    prediction.markScored(points, clock);
                    repository.save(prediction);
                    totalScored++;
                } else if (prediction.type().isMatchAssister() && snapshot.assisterPlayerIds() != null) {
                    int points = scoringService.scoreMatchAssister(prediction, snapshot.assisterPlayerIds());
                    prediction.markScored(points, clock);
                    repository.save(prediction);
                    totalScored++;
                } else if (prediction.type().isMatchExtraTimeWinner() && snapshot.resultDuration() != null) {
                    int points = scoringService.scoreMatchExtraTimeWinner(prediction, snapshot.resultDuration(), snapshot.winnerTeamId());
                    prediction.markScored(points, clock);
                    repository.save(prediction);
                    totalScored++;
                } else if (prediction.type().isMatchPenaltyWinner() && snapshot.resultDuration() != null) {
                    int points = scoringService.scoreMatchPenaltyWinner(prediction, snapshot.resultDuration(), snapshot.winnerTeamId());
                    prediction.markScored(points, clock);
                    repository.save(prediction);
                    totalScored++;
                }
            } catch (RuntimeException e) {
                failed++;
                log.error("[scoring] skipped poison prediction -- predictionId={}, type={}, matchId={}",
                    prediction.id(), prediction.type().value(), command.matchId(), e);
            }
        }
        if (failed > 0) {
            log.warn("[scoring] match {} scored {} predictions, {} skipped due to errors",
                command.matchId(), totalScored, failed);
        }

        // C1: once this match's whole matchday has finished + scored, signal the
        // wallet BC (matchday coin placement + streak). Re-fires harmlessly after
        // an admin score correction -- idempotency is downstream (ledger ref).
        Optional<MatchdayCompletion.MatchdayRef> ref = matchdayCompletion.matchdayOf(command.matchId());
        ref.ifPresent(r -> {
            if (matchdayCompletion.isMatchdayFinished(r.competitionCode(), r.matchday())) {
                DomainEventPublisher.publish(new MatchdayScored(r.competitionCode(), r.matchday()));
            }
        });

        return totalScored;
    }
}
