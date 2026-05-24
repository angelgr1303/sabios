package app.sabios.core.prediction.infrastructure.listener.projection;

import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.leaderboard.LeaderboardSnapshot;
import app.sabios.core.prediction.domain.model.leaderboard.LeaderboardSnapshotRepository;
import app.sabios.core.prediction.infrastructure.domain.model.PredictionHibernateRepository;
import app.sabios.core.tournament.domain.event.match.MatchFinished;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.SpringEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * After a match finishes and scoring completes, snapshots the current
 * leaderboard state for every league that had predictions on that match.
 *
 * <p>Runs AFTER_COMMIT in a new transaction so the scored predictions are
 * already visible. Idempotent: if a snapshot row already exists for
 * (league, user, matchday), it updates position/points rather than inserting
 * a duplicate.</p>
 */
@Component
public class OnMatchFinishedSnapshotLeaderboardListener {

    private static final Logger log = LoggerFactory.getLogger(OnMatchFinishedSnapshotLeaderboardListener.class);

    private final PredictionRepository predictionRepository;
    private final PredictionHibernateRepository predictionsImpl;
    private final MatchRepository matchRepository;
    private final LeaderboardSnapshotRepository snapshotRepository;

    public OnMatchFinishedSnapshotLeaderboardListener(
        PredictionRepository predictionRepository,
        PredictionHibernateRepository predictionsImpl,
        MatchRepository matchRepository,
        LeaderboardSnapshotRepository snapshotRepository
    ) {
        this.predictionRepository = predictionRepository;
        this.predictionsImpl = predictionsImpl;
        this.matchRepository = matchRepository;
        this.snapshotRepository = snapshotRepository;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<MatchFinished> event) {
        var domain = event.getDomainEvent();
        var command = domain.command();
        if (command == null) return;
        String matchId = command.id();

        // Resolve matchday from the match entity.
        Match match = matchRepository.findBy(matchId).orElse(null);
        if (match == null) {
            log.warn("[snapshot] match not found: {}", matchId);
            return;
        }
        String matchday = match.matchday();

        // Find all leagues that had predictions on this match.
        List<Prediction> predictions = predictionRepository.findByMatchIdAcrossLeagues(matchId);
        Set<String> leagueIds = predictions.stream()
            .map(Prediction::leagueId)
            .collect(Collectors.toSet());

        if (leagueIds.isEmpty()) return;

        LocalDateTime now = LocalDateTime.now();

        for (String leagueId : leagueIds) {
            // Compute current leaderboard for the league.
            List<LeaderboardEntry> leaderboard = predictionsImpl.leaderboard(leagueId);

            // Assign positions (same logic as the controller).
            int position = 0;
            Long previousPoints = null;
            int rank = 0;
            for (LeaderboardEntry entry : leaderboard) {
                position++;
                long rowPoints = entry.points == null ? 0L : entry.points;
                if (previousPoints == null || rowPoints != previousPoints) {
                    rank = position;
                    previousPoints = rowPoints;
                }
                entry.position = rank;
            }

            // Upsert a snapshot row for each member.
            for (LeaderboardEntry entry : leaderboard) {
                long pts = entry.points == null ? 0L : entry.points;
                Optional<LeaderboardSnapshot> existing = snapshotRepository.findByLeagueUserMatchday(
                    leagueId, entry.userId, matchday
                );
                if (existing.isPresent()) {
                    existing.get().updatePosition(entry.position, pts, now);
                    snapshotRepository.merge(existing.get());
                } else {
                    LeaderboardSnapshot snap = new LeaderboardSnapshot(
                        UUID.randomUUID().toString(),
                        leagueId,
                        entry.userId,
                        matchday,
                        entry.position,
                        pts,
                        now
                    );
                    snapshotRepository.save(snap);
                }
            }
        }

        log.info("[snapshot] leaderboard snapshots saved — matchId={}, matchday={}, leagues={}",
            matchId, matchday, leagueIds.size());
    }
}
