package app.sabios.core.prediction.infrastructure.listener.push;

import app.sabios.core.tournament.domain.event.match.MatchScheduled;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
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

import java.util.Map;

/**
 * After a match is scheduled with both teams assigned and
 * {@code predictableNotifiedAt} is null, sends a web push to all users
 * announcing the new phase is available for predictions.
 *
 * <p>This primarily fires for knockout matches that only become predictable
 * once the upstream provider assigns teams (after group-stage results).</p>
 */
@Component
public class OnNewPredictableMatchesWebPushSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnNewPredictableMatchesWebPushSpringListener.class);

    private static final Map<String, String> STAGE_LABELS = Map.of(
        "round_of_16", "Octavos de final",
        "quarter", "Cuartos de final",
        "semi", "Semifinales",
        "final", "la Final"
    );

    private final MatchRepository matchRepository;
    private final WebPushService webPushService;

    public OnNewPredictableMatchesWebPushSpringListener(
        MatchRepository matchRepository,
        WebPushService webPushService
    ) {
        this.matchRepository = matchRepository;
        this.webPushService = webPushService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<MatchScheduled> event) {
        if (!webPushService.isEnabled()) return;

        var command = event.getDomainEvent().command();
        if (command == null) return;

        // Only notify for knockout-stage matches -- group matches are available
        // from the start and don't represent a "new phase".
        String stage = command.stage();
        if ("group".equals(stage)) return;

        String matchId = command.id();
        Match match = matchRepository.findBy(matchId).orElse(null);
        if (match == null) return;

        // Guard: both teams must be assigned and not yet notified.
        if (match.homeTeamId() == null || match.awayTeamId() == null) return;
        if (match.predictableNotifiedAt() != null) return;

        String stageLabel = STAGE_LABELS.getOrDefault(stage, stage);
        String body = "📋 ¡Nueva fase disponible! Ya puedes predecir " + stageLabel + ".";

        webPushService.sendToAll("Sabios ⚽", body, "/home/matches");

        match.markPredictableNotified();
        matchRepository.save(match);

        log.info("[webpush] new-predictable push -- matchId={}, stage={}", matchId, stage);
    }
}
