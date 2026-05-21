package app.sabios.core.prediction.infrastructure.listener.push;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.event.match.MatchFinished;
import app.sabios.shared.ddd.SpringEvent;
import app.sabios.shared.infrastructure.async.AsyncConfig;
import app.sabios.shared.infrastructure.push.PushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * After a match finishes, push every league where members predicted that
 * match a "results published" notification with their personal point delta.
 *
 * <p>Runs in a fresh transaction with a short SLO — the scoring listener has
 * already committed by the time we get here, so {@code points_awarded} is
 * accurate to read.</p>
 */
@Component
public class OnMatchFinishedNotifyLeaguesSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnMatchFinishedNotifyLeaguesSpringListener.class);

    private final PredictionRepository predictionRepository;
    private final MembershipRepository membershipRepository;
    private final LeagueRepository leagueRepository;
    private final PushService pushService;

    public OnMatchFinishedNotifyLeaguesSpringListener(
        PredictionRepository predictionRepository,
        MembershipRepository membershipRepository,
        LeagueRepository leagueRepository,
        PushService pushService
    ) {
        this.predictionRepository = predictionRepository;
        this.membershipRepository = membershipRepository;
        this.leagueRepository = leagueRepository;
        this.pushService = pushService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<MatchFinished> event) {
        var domain = event.getDomainEvent();
        var command = domain.command();
        if (command == null) return;
        String matchId = command.id();

        // All match_exact predictions for this match across every league.
        List<Prediction> predictions = predictionRepository.findByMatchIdAcrossLeagues(matchId);
        if (predictions.isEmpty()) return;

        // Group by league so we can label each push with the league name.
        var byLeague = predictions.stream()
            .collect(Collectors.groupingBy(Prediction::leagueId));

        byLeague.forEach((leagueId, preds) -> {
            League league = leagueRepository.findBy(leagueId).orElse(null);
            String leagueName = league == null ? "tu liga" : league.name();
            for (Prediction p : preds) {
                Membership m = membershipRepository.findByLeagueAndUser(leagueId, p.userId()).orElse(null);
                if (m == null) continue; // user no longer in this league
                Map<String, String> data = new HashMap<>();
                data.put("type", "match_scored");
                data.put("leagueId", leagueId);
                data.put("matchId", matchId);
                int points = p.pointsAwarded();
                String body = points > 0
                    ? "Sumas " + points + " pts en " + leagueName + "."
                    : "No has acertado este. ¡A por el siguiente!";
                pushService.sendToUser(p.userId(), "Resultado publicado", body, data);
            }
        });
        log.info("[notify] match-finished push delivered — matchId={}", matchId);
    }
}
