package app.sabios.core.prediction.infrastructure.listener.push;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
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
import java.util.stream.Collectors;

/**
 * After a match finishes, web-push every user who predicted on that match
 * with the final score.
 */
@Component
public class OnMatchFinishedWebPushSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnMatchFinishedWebPushSpringListener.class);

    private final PredictionRepository predictionRepository;
    private final MembershipRepository membershipRepository;
    private final LeagueRepository leagueRepository;
    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final WebPushService webPushService;

    public OnMatchFinishedWebPushSpringListener(
        PredictionRepository predictionRepository,
        MembershipRepository membershipRepository,
        LeagueRepository leagueRepository,
        MatchRepository matchRepository,
        TeamRepository teamRepository,
        WebPushService webPushService
    ) {
        this.predictionRepository = predictionRepository;
        this.membershipRepository = membershipRepository;
        this.leagueRepository = leagueRepository;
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

        Match match = matchRepository.findBy(matchId).orElse(null);
        if (match == null) return;

        String homeName = teamName(match.homeTeamId());
        String awayName = teamName(match.awayTeamId());
        int homeGoals = match.homeGoals() != null ? match.homeGoals() : 0;
        int awayGoals = match.awayGoals() != null ? match.awayGoals() : 0;

        String body = homeName + " " + homeGoals + " - " + awayGoals + " " + awayName
            + " — Revisa tus puntos!";

        // Find all users who predicted on this match (across leagues).
        List<Prediction> predictions = predictionRepository.findByMatchIdAcrossLeagues(matchId);
        var userIds = predictions.stream()
            .map(Prediction::userId)
            .collect(Collectors.toSet());

        for (String userId : userIds) {
            webPushService.send(userId, "Resultado final", body, "/home/matches");
        }

        log.info("[webpush-notify] match-finished — matchId={}, recipients={}", matchId, userIds.size());
    }

    private String teamName(String teamId) {
        if (teamId == null) return "?";
        Team t = teamRepository.findBy(teamId).orElse(null);
        return t == null ? "?" : t.name();
    }
}
