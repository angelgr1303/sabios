package app.sabios.core.prediction.infrastructure.listener.push;

import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.event.match.MatchFinished;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.SpringEvent;
import app.sabios.shared.infrastructure.async.AsyncConfig;
import app.sabios.shared.infrastructure.push.WebPushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * After a match finishes and predictions are scored, sends a web push to
 * every user who had predictions on that match, informing them that their
 * points are ready.
 *
 * <p>Runs async + AFTER_COMMIT so the scoring handler has already persisted
 * the point values by the time this listener reads them.</p>
 */
@Component
public class OnPredictionsScoredWebPushSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnPredictionsScoredWebPushSpringListener.class);

    private final PredictionRepository predictionRepository;
    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final WebPushService webPushService;

    public OnPredictionsScoredWebPushSpringListener(
        PredictionRepository predictionRepository,
        MatchRepository matchRepository,
        TeamRepository teamRepository,
        WebPushService webPushService
    ) {
        this.predictionRepository = predictionRepository;
        this.matchRepository = matchRepository;
        this.teamRepository = teamRepository;
        this.webPushService = webPushService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<MatchFinished> event) {
        if (!webPushService.isEnabled()) return;

        var domain = event.getDomainEvent();
        var command = domain.command();
        if (command == null) return;
        String matchId = command.id();

        List<Prediction> predictions = predictionRepository.findByMatchIdAcrossLeagues(matchId);
        if (predictions.isEmpty()) return;

        Set<String> userIds = predictions.stream()
            .map(Prediction::userId)
            .collect(Collectors.toSet());

        String home = "?";
        String away = "?";
        Match match = matchRepository.findBy(matchId).orElse(null);
        if (match != null) {
            home = teamName(match.homeTeamId());
            away = teamName(match.awayTeamId());
        }

        String body = "🏆 ¡Tus puntos del " + home + " vs " + away + " están listos!";

        for (String userId : userIds) {
            webPushService.send(userId, "Sabios ⚽", body, "/home/leagues");
        }

        log.info("[webpush] predictions-scored push -- matchId={}, recipients={}", matchId, userIds.size());
    }

    private String teamName(String teamId) {
        if (teamId == null) return "?";
        Team t = teamRepository.findBy(teamId).orElse(null);
        return t == null ? "?" : t.name();
    }
}
