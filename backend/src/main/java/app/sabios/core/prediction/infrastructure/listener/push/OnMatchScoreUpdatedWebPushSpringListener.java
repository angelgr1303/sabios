package app.sabios.core.prediction.infrastructure.listener.push;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.event.match.MatchScoreUpdated;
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
 * When a live match score changes, web-push a goal notification to all users
 * who predicted on that match.
 */
@Component
public class OnMatchScoreUpdatedWebPushSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnMatchScoreUpdatedWebPushSpringListener.class);

    private final PredictionRepository predictionRepository;
    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final WebPushService webPushService;

    public OnMatchScoreUpdatedWebPushSpringListener(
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
    public void on(SpringEvent<MatchScoreUpdated> event) {
        if (!webPushService.isEnabled()) return;

        var domain = event.getDomainEvent();
        var command = domain.command();
        if (command == null) return;
        String matchId = command.id();

        Match match = matchRepository.findBy(matchId).orElse(null);
        if (match == null) return;

        // Only notify for live matches (score updates during live play = goal).
        if (match.status() == null || !match.status().isLive()) return;

        String homeName = teamName(match.homeTeamId());
        String awayName = teamName(match.awayTeamId());
        int homeGoals = command.homeGoals() != null ? command.homeGoals() : 0;
        int awayGoals = command.awayGoals() != null ? command.awayGoals() : 0;

        String body = homeName + " " + homeGoals + " - " + awayGoals + " " + awayName;

        // Find all users who predicted on this match (across leagues).
        List<Prediction> predictions = predictionRepository.findByMatchIdAcrossLeagues(matchId);
        var userIds = predictions.stream()
            .map(Prediction::userId)
            .collect(Collectors.toSet());

        for (String userId : userIds) {
            webPushService.send(userId, "Gol!", body, "/home/matches");
        }

        log.info("[webpush-notify] goal scored — matchId={}, score={}:{}, recipients={}",
            matchId, homeGoals, awayGoals, userIds.size());
    }

    private String teamName(String teamId) {
        if (teamId == null) return "?";
        Team t = teamRepository.findBy(teamId).orElse(null);
        return t == null ? "?" : t.name();
    }
}
