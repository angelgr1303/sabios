package app.sabios.core.prediction.infrastructure.schedule;

import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.core.user.domain.model.NotificationLog;
import app.sabios.core.user.domain.model.NotificationLogRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.infrastructure.email.EmailService;
import app.sabios.shared.infrastructure.push.PushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Scans every 15 minutes for matches kicking off within the next 60 minutes,
 * and for each {@code (user, league)} pair where a prediction is still missing,
 * sends ONE push + ONE email digest with the list of pending matches.
 *
 * <p>Dedupe is keyed by {@code (userId, "prediction_lock_soon", matchId)} via
 * {@link NotificationLogRepository} — a user gets at most one nudge per match
 * per lifetime.</p>
 */
@Component
public class KickoffDigestScheduler {

    private static final Logger log = LoggerFactory.getLogger(KickoffDigestScheduler.class);
    private static final String KIND = "prediction_lock_soon";
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("EEE HH:mm");

    private final MatchRepository matchRepository;
    private final PredictionRepository predictionRepository;
    private final MembershipRepository membershipRepository;
    private final LeagueRepository leagueRepository;
    private final UserRepository userRepository;
    private final TeamRepository teamRepository;
    private final NotificationLogRepository logRepository;
    private final EmailService emailService;
    private final PushService pushService;

    /**
     * Whether to also deliver this digest over email. The push channel below
     * carries the same nudge, so email is redundant and fans out to thousands
     * of recipients per match — disabled by default to protect sender
     * reputation / quota. Flip {@code app.notify.kickoff-digest.email-enabled}
     * (env {@code KICKOFF_DIGEST_EMAIL}) to re-enable.
     */
    @Value("${app.notify.kickoff-digest.email-enabled:false}")
    private boolean emailEnabled;

    public KickoffDigestScheduler(
        MatchRepository matchRepository,
        PredictionRepository predictionRepository,
        MembershipRepository membershipRepository,
        LeagueRepository leagueRepository,
        UserRepository userRepository,
        TeamRepository teamRepository,
        NotificationLogRepository logRepository,
        EmailService emailService,
        PushService pushService
    ) {
        this.matchRepository = matchRepository;
        this.predictionRepository = predictionRepository;
        this.membershipRepository = membershipRepository;
        this.leagueRepository = leagueRepository;
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.logRepository = logRepository;
        this.emailService = emailService;
        this.pushService = pushService;
    }

    @Scheduled(fixedDelayString = "${app.notify.kickoff-digest.delay-ms:900000}", initialDelay = 30_000)
    public void run() {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime cutoff = now.plus(Duration.ofMinutes(60));

        List<Match> upcoming;
        try {
            upcoming = matchRepository.liveOrScheduledTilNowPlus(Duration.ofMinutes(60));
        } catch (Exception ex) {
            log.warn("[digest] match query failed: {}", ex.getMessage());
            return;
        }

        // Only "scheduled" matches kicking off within the next 60 minutes.
        upcoming = upcoming.stream()
            .filter(m -> m.status() != null && m.status().isScheduled())
            .filter(m -> m.kickoffAt() != null && m.kickoffAt().isAfter(now) && m.kickoffAt().isBefore(cutoff))
            .toList();

        if (upcoming.isEmpty()) {
            return;
        }

        // Build a single label per match (cached) so we don't re-query the team
        // repo for every recipient.
        Map<String, String> matchLabels = new HashMap<>();
        Map<String, String> matchKickoffs = new HashMap<>();
        for (Match m : upcoming) {
            matchLabels.put(m.id(), labelFor(m));
            matchKickoffs.put(m.id(), m.kickoffAt().format(FMT));
        }

        // For each match: for each league with at least one membership, find
        // members who DON'T have a match_exact prediction and queue a digest.
        // We aggregate per (userId) across matches so one user gets one email.
        Map<String, List<Match>> pendingByUser = new HashMap<>();

        for (Match m : upcoming) {
            // Anyone who already predicted match_exact for this match.
            List<Prediction> existing = predictionRepository.findByMatchIdAcrossLeagues(m.id());
            Set<String> userIdsWhoPredicted = existing.stream()
                .filter(p -> p.type() != null && PredictionType.MATCH_EXACT.equals(p.type().value()))
                .map(Prediction::userId)
                .collect(Collectors.toSet());

            // Every active member across every league.
            var allLeagues = leagueRepository.all();
            Set<String> activeUserIds = allLeagues.stream()
                .flatMap(l -> membershipRepository.findActiveByLeague(l.id()).stream())
                .map(Membership::userId)
                .collect(Collectors.toSet());

            for (String userId : activeUserIds) {
                if (userIdsWhoPredicted.contains(userId)) continue;
                if (logRepository.exists(userId, KIND, m.id())) continue;
                pendingByUser.computeIfAbsent(userId, k -> new ArrayList<>()).add(m);
            }
        }

        for (Map.Entry<String, List<Match>> entry : pendingByUser.entrySet()) {
            String userId = entry.getKey();
            List<Match> matches = entry.getValue();
            User user = userRepository.findBy(userId).orElse(null);
            if (user == null) continue;

            // Mark every match as digested BEFORE we send so a transient
            // failure doesn't cause re-sends on the next tick. Acceptable
            // trade-off — losing one digest is better than spamming.
            for (Match m : matches) {
                try {
                    logRepository.save(new NotificationLog(UUID.randomUUID().toString(), userId, KIND, m.id()));
                } catch (Exception ex) {
                    // Most likely the unique-key collided with a concurrent
                    // tick — ignore.
                }
            }

            // Email digest.
            if (emailEnabled && user.emailNotificationsEnabled()) {
                List<Map<String, Object>> rows = matches.stream()
                    .map(m -> Map.<String, Object>of(
                        "label", matchLabels.getOrDefault(m.id(), "Partido"),
                        "kickoffAt", matchKickoffs.getOrDefault(m.id(), "")
                    ))
                    .toList();
                emailService.send(
                    user.email(),
                    "Tus predicciones están a punto de bloquearse",
                    "prediction_lock_soon",
                    Map.of(
                        "displayName", user.displayName() == null ? "sabio" : user.displayName(),
                        "matches", rows
                    )
                );
            }

            // Single push summarising the count.
            Map<String, String> data = new HashMap<>();
            data.put("type", "prediction_lock_soon");
            data.put("count", String.valueOf(matches.size()));
            String body = matches.size() == 1
                ? "Un partido arranca en menos de 1h y aún no has predicho."
                : "Tienes " + matches.size() + " predicciones pendientes en partidos de la próxima hora.";
            pushService.sendToUser(user.id(), "⏰ Predicciones por bloquearse", body, data);
        }
        log.info("[digest] kickoff digest tick — matches={}, recipients={}", upcoming.size(), pendingByUser.size());
    }

    private String labelFor(Match m) {
        String home = teamName(m.homeTeamId());
        String away = teamName(m.awayTeamId());
        return home + " vs " + away;
    }

    private String teamName(String teamId) {
        if (teamId == null) return "?";
        Team t = teamRepository.findBy(teamId).orElse(null);
        return t == null ? "?" : t.name();
    }
}
