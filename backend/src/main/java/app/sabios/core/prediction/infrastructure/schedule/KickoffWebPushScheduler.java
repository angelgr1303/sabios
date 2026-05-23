package app.sabios.core.prediction.infrastructure.schedule;

import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.core.user.domain.model.NotificationLog;
import app.sabios.core.user.domain.model.NotificationLogRepository;
import app.sabios.shared.infrastructure.push.WebPushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Runs every minute. Finds matches kicking off within the next 5 minutes
 * that haven't been notified yet, and sends a web push to all league members
 * who have predictions in those matches' leagues.
 *
 * <p>Dedupe is keyed by {@code (userId, "webpush_kickoff_5min", matchId)} via
 * {@link NotificationLogRepository} to guarantee at-most-once delivery.</p>
 */
@Component
public class KickoffWebPushScheduler {

    private static final Logger log = LoggerFactory.getLogger(KickoffWebPushScheduler.class);
    private static final String KIND = "webpush_kickoff_5min";

    private final MatchRepository matchRepository;
    private final MembershipRepository membershipRepository;
    private final LeagueRepository leagueRepository;
    private final TeamRepository teamRepository;
    private final NotificationLogRepository logRepository;
    private final WebPushService webPushService;

    public KickoffWebPushScheduler(
        MatchRepository matchRepository,
        MembershipRepository membershipRepository,
        LeagueRepository leagueRepository,
        TeamRepository teamRepository,
        NotificationLogRepository logRepository,
        WebPushService webPushService
    ) {
        this.matchRepository = matchRepository;
        this.membershipRepository = membershipRepository;
        this.leagueRepository = leagueRepository;
        this.teamRepository = teamRepository;
        this.logRepository = logRepository;
        this.webPushService = webPushService;
    }

    @Scheduled(fixedDelayString = "${app.push.kickoff-check-delay-ms:60000}", initialDelay = 45_000)
    public void run() {
        if (!webPushService.isEnabled()) return;

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime cutoff = now.plus(Duration.ofMinutes(5));

        List<Match> upcoming;
        try {
            upcoming = matchRepository.liveOrScheduledTilNowPlus(Duration.ofMinutes(5));
        } catch (Exception ex) {
            log.warn("[kickoff-push] match query failed: {}", ex.getMessage());
            return;
        }

        // Only matches that are still "scheduled" and kick off within 5 minutes.
        upcoming = upcoming.stream()
            .filter(m -> m.status() != null && m.status().isScheduled())
            .filter(m -> m.kickoffAt() != null && m.kickoffAt().isAfter(now) && m.kickoffAt().isBefore(cutoff))
            .toList();

        if (upcoming.isEmpty()) return;

        // Collect all active users across all leagues (simple approach for
        // the WC — the total user set is small enough).
        Set<String> allActiveUserIds = new HashSet<>();
        var allLeagues = leagueRepository.all();
        for (var league : allLeagues) {
            List<Membership> members = membershipRepository.findActiveByLeague(league.id());
            for (Membership m : members) {
                allActiveUserIds.add(m.userId());
            }
        }

        int sent = 0;
        for (Match m : upcoming) {
            String homeName = teamName(m.homeTeamId());
            String awayName = teamName(m.awayTeamId());
            String body = homeName + " vs " + awayName + " empieza en 5 minutos";

            for (String userId : allActiveUserIds) {
                if (logRepository.exists(userId, KIND, m.id())) continue;

                try {
                    logRepository.save(new NotificationLog(
                        UUID.randomUUID().toString(), userId, KIND, m.id()
                    ));
                } catch (Exception ex) {
                    // Unique key collision — already sent.
                    continue;
                }

                webPushService.send(userId, "Partido a punto de empezar", body, "/home/matches");
                sent++;
            }
        }

        if (sent > 0) {
            log.info("[kickoff-push] sent {} web push notifications for {} upcoming matches",
                sent, upcoming.size());
        }
    }

    private String teamName(String teamId) {
        if (teamId == null) return "?";
        Team t = teamRepository.findBy(teamId).orElse(null);
        return t == null ? "?" : t.name();
    }
}
