package app.sabios.core.prediction.infrastructure.schedule;

import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.infrastructure.push.WebPushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Sends a web push notification ~30 minutes before kickoff to every user
 * who has at least one prediction on the match (across all leagues).
 *
 * <p>Runs every 5 minutes (configurable). Uses a 5-minute query window
 * ({@code NOW+25min .. NOW+30min}) so that each match is caught exactly
 * once per scheduler tick. The {@code kickoffNotifiedAt} field on the
 * Match aggregate acts as an at-most-once guard.</p>
 */
@Component
public class KickoffReminderScheduler {

    private static final Logger log = LoggerFactory.getLogger(KickoffReminderScheduler.class);

    private final MatchRepository matchRepository;
    private final PredictionRepository predictionRepository;
    private final TeamRepository teamRepository;
    private final WebPushService webPushService;

    public KickoffReminderScheduler(
        MatchRepository matchRepository,
        PredictionRepository predictionRepository,
        TeamRepository teamRepository,
        WebPushService webPushService
    ) {
        this.matchRepository = matchRepository;
        this.predictionRepository = predictionRepository;
        this.teamRepository = teamRepository;
        this.webPushService = webPushService;
    }

    @Scheduled(fixedDelayString = "${app.push.kickoff-reminder-interval-ms:300000}")
    @Transactional
    public void run() {
        if (!webPushService.isEnabled()) return;

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime from = now.plusMinutes(25);
        LocalDateTime to = now.plusMinutes(30);

        List<Match> matches = matchRepository.findScheduledKickoffBetweenNotNotified(from, to);
        if (matches.isEmpty()) return;

        for (Match match : matches) {
            notifyForMatch(match);
            match.markKickoffNotified();
            matchRepository.save(match);
        }

        log.info("[kickoff-reminder] notified {} match(es)", matches.size());
    }

    private void notifyForMatch(Match match) {
        List<Prediction> predictions = predictionRepository.findByMatchIdAcrossLeagues(match.id());
        if (predictions.isEmpty()) return;

        Set<String> userIds = predictions.stream()
            .map(Prediction::userId)
            .collect(Collectors.toSet());

        String home = teamName(match.homeTeamId());
        String away = teamName(match.awayTeamId());
        String body = "⏰ " + home + " vs " + away + " empieza en 30 minutos!";

        for (String userId : userIds) {
            webPushService.send(userId, "Sabios ⚽", body, "/home/matches");
        }
    }

    private String teamName(String teamId) {
        if (teamId == null) return "?";
        Team t = teamRepository.findBy(teamId).orElse(null);
        return t == null ? "?" : t.name();
    }
}
