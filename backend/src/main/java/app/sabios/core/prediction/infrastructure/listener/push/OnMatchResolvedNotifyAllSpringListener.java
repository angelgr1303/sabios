package app.sabios.core.prediction.infrastructure.listener.push;

import app.sabios.core.tournament.domain.event.match.MatchResolved;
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

/**
 * When an admin resolves a match (attaches MVP / cards / goalscorers), notifies
 * EVERY user with a web push so they know the post-match data — and therefore
 * the PLATINUM match-level points (mvp, cards, scorers) — is now published.
 *
 * <p>Broadcasts to all active subscriptions via {@link WebPushService#sendToAll}
 * rather than only users who predicted the match: the resolution is a
 * tournament-wide event the host announces to the whole base.</p>
 *
 * <p>Runs async + AFTER_COMMIT + REQUIRES_NEW, mirroring
 * {@link OnPredictionsScoredWebPushSpringListener}, so the resolution has
 * committed before we read team names.</p>
 */
@Component
public class OnMatchResolvedNotifyAllSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnMatchResolvedNotifyAllSpringListener.class);

    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final WebPushService webPushService;

    public OnMatchResolvedNotifyAllSpringListener(
        MatchRepository matchRepository,
        TeamRepository teamRepository,
        WebPushService webPushService
    ) {
        this.matchRepository = matchRepository;
        this.teamRepository = teamRepository;
        this.webPushService = webPushService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<MatchResolved> event) {
        if (!webPushService.isEnabled()) return;

        var command = event.getDomainEvent().command();
        if (command == null) return;
        String matchId = command.id();

        String home = "?";
        String away = "?";
        Match match = matchRepository.findBy(matchId).orElse(null);
        if (match != null) {
            home = teamName(match.homeTeamId());
            away = teamName(match.awayTeamId());
        }

        String body = "📋 Ya están los datos del " + home + " vs " + away
            + ": MVP, tarjetas y goleadores. ¡Mira cuántos puntos has sacado!";

        int sent = webPushService.sendToAll("Sabios ⚽", body, "/home/matches");
        log.info("[webpush] match-resolved broadcast -- matchId={}, subscriptions={}", matchId, sent);
    }

    private String teamName(String teamId) {
        if (teamId == null) return "?";
        Team t = teamRepository.findBy(teamId).orElse(null);
        return t == null ? "?" : t.name();
    }
}
