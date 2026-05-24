package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.achievement.domain.command.UnlockAchievement;
import app.sabios.core.achievement.domain.model.UserAchievementRepository;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.model.leaderboard.LeaderboardSnapshot;
import app.sabios.core.prediction.domain.model.leaderboard.LeaderboardSnapshotRepository;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Admin endpoints for backfilling historical data (leaderboard snapshots,
 * achievements) that was not captured before the respective features went live.
 */
@RestController
@RequestMapping("/api/v1/admin/backfill")
@PreAuthorize("hasRole('ADMIN')")
public class AdminBackfillController {

    private final LeagueRepository leagueRepository;
    private final PredictionRepository predictionRepository;
    private final LeaderboardSnapshotRepository snapshotRepository;
    private final MembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final UserAchievementRepository userAchievementRepository;
    private final MatchRepository matchRepository;
    private final CommandBus bus;

    public AdminBackfillController(
        LeagueRepository leagueRepository,
        PredictionRepository predictionRepository,
        LeaderboardSnapshotRepository snapshotRepository,
        MembershipRepository membershipRepository,
        UserRepository userRepository,
        UserAchievementRepository userAchievementRepository,
        MatchRepository matchRepository,
        CommandBus bus
    ) {
        this.leagueRepository = leagueRepository;
        this.predictionRepository = predictionRepository;
        this.snapshotRepository = snapshotRepository;
        this.membershipRepository = membershipRepository;
        this.userRepository = userRepository;
        this.userAchievementRepository = userAchievementRepository;
        this.matchRepository = matchRepository;
        this.bus = bus;
    }

    // -------------------------------------------------------------------------
    // Endpoint 1: Leaderboard snapshot backfill
    // -------------------------------------------------------------------------

    /**
     * Backfills leaderboard snapshots for all leagues. For each league, computes
     * the current leaderboard (sum of pointsAwarded) and creates a snapshot per
     * member with matchday = "CURRENT".
     *
     * <p>Idempotent: uses the unique constraint (league, user, matchday) — if a
     * snapshot already exists it updates position/points in place.</p>
     */
    @PostMapping("/leaderboard")
    @Transactional
    public Map<String, Object> backfillLeaderboard() {
        List<League> leagues = leagueRepository.all();
        int snapshotsCreated = 0;
        int snapshotsUpdated = 0;
        LocalDateTime now = LocalDateTime.now();

        for (League league : leagues) {
            List<LeaderboardEntry> leaderboard = predictionRepository.leaderboard(league.id());
            if (leaderboard.isEmpty()) {
                continue;
            }

            for (int i = 0; i < leaderboard.size(); i++) {
                LeaderboardEntry entry = leaderboard.get(i);
                int position = i + 1;
                long points = entry.points != null ? entry.points : 0L;

                var existing = snapshotRepository.findByLeagueUserMatchday(
                    league.id(), entry.userId, "CURRENT");

                if (existing.isPresent()) {
                    existing.get().updatePosition(position, points, now);
                    snapshotRepository.merge(existing.get());
                    snapshotsUpdated++;
                } else {
                    LeaderboardSnapshot snapshot = new LeaderboardSnapshot(
                        UUID.randomUUID().toString(),
                        league.id(),
                        entry.userId,
                        "CURRENT",
                        position,
                        points,
                        now
                    );
                    snapshotRepository.save(snapshot);
                    snapshotsCreated++;
                }
            }
        }

        return Map.of(
            "success", true,
            "leaguesProcessed", leagues.size(),
            "snapshotsCreated", snapshotsCreated,
            "snapshotsUpdated", snapshotsUpdated
        );
    }

    // -------------------------------------------------------------------------
    // Endpoint 2: Achievement recompute
    // -------------------------------------------------------------------------

    /**
     * Recomputes achievements for ALL users by checking each condition against
     * current data. Uses the existing {@code UnlockAchievement} command which is
     * idempotent (skips if already unlocked).
     */
    @PostMapping("/achievements")
    @Transactional
    public Map<String, Object> recomputeAchievements() {
        List<User> users = userRepository.all();
        int achievementsUnlocked = 0;

        for (User user : users) {
            achievementsUnlocked += checkAchievementsForUser(user.id());
        }

        return Map.of(
            "success", true,
            "usersProcessed", users.size(),
            "achievementsUnlocked", achievementsUnlocked
        );
    }

    private int checkAchievementsForUser(String userId) {
        int unlocked = 0;

        // Collect all leagues the user is a member of
        List<League> userLeagues = leagueRepository.findAllForUser(userId);

        // --- first_prediction ---
        for (League league : userLeagues) {
            List<Prediction> predictions = predictionRepository.findByUserAndLeague(userId, league.id());
            if (!predictions.isEmpty()) {
                unlocked += unlockIfMissing(userId, "first_prediction");
                break;
            }
        }

        // --- all_groups_predicted ---
        for (League league : userLeagues) {
            List<Prediction> groupPredictions = predictionRepository.findByLeagueAndUserAndType(
                league.id(), userId, PredictionType.GROUP_WINNER);
            if (groupPredictions.size() >= 12) {
                unlocked += unlockIfMissing(userId, "all_groups_predicted");
                break;
            }
        }

        // --- all_matches_predicted ---
        int totalMatches = matchRepository.all().size();
        if (totalMatches > 0) {
            for (League league : userLeagues) {
                List<Prediction> matchPredictions = predictionRepository.findByLeagueAndUserAndType(
                    league.id(), userId, PredictionType.MATCH_EXACT);
                if (matchPredictions.size() >= totalMatches) {
                    unlocked += unlockIfMissing(userId, "all_matches_predicted");
                    break;
                }
            }
        }

        // --- first_exact_score ---
        for (League league : userLeagues) {
            List<Prediction> predictions = predictionRepository.findByLeagueAndUserAndType(
                league.id(), userId, PredictionType.MATCH_EXACT);
            boolean hasExact = predictions.stream()
                .anyMatch(p -> p.isScored() && p.pointsAwarded() > 0);
            if (hasExact) {
                unlocked += unlockIfMissing(userId, "first_exact_score");
                break;
            }
        }

        // --- first_pichichi ---
        for (League league : userLeagues) {
            List<Prediction> predictions = predictionRepository.findByLeagueAndUserAndType(
                league.id(), userId, PredictionType.TOP_SCORER);
            boolean hasPichichi = predictions.stream()
                .anyMatch(p -> p.isScored() && p.pointsAwarded() > 0);
            if (hasPichichi) {
                unlocked += unlockIfMissing(userId, "first_pichichi");
                break;
            }
        }

        // --- first_tournament_winner ---
        for (League league : userLeagues) {
            List<Prediction> predictions = predictionRepository.findByLeagueAndUserAndType(
                league.id(), userId, PredictionType.TOURNAMENT_WINNER);
            boolean hasWinner = predictions.stream()
                .anyMatch(p -> p.isScored() && p.pointsAwarded() > 0);
            if (hasWinner) {
                unlocked += unlockIfMissing(userId, "first_tournament_winner");
                break;
            }
        }

        // --- streak_3, streak_5, streak_10 ---
        for (League league : userLeagues) {
            List<Prediction> scored = predictionRepository.findByUserAndLeague(userId, league.id())
                .stream()
                .filter(Prediction::isScored)
                .sorted(Comparator.comparing(Prediction::scoredAt))
                .toList();

            int maxStreak = computeMaxStreak(scored);
            if (maxStreak >= 3) {
                unlocked += unlockIfMissing(userId, "streak_3");
            }
            if (maxStreak >= 5) {
                unlocked += unlockIfMissing(userId, "streak_5");
            }
            if (maxStreak >= 10) {
                unlocked += unlockIfMissing(userId, "streak_10");
            }
        }

        // --- top_3 and league_leader ---
        for (League league : userLeagues) {
            List<LeaderboardEntry> leaderboard = predictionRepository.leaderboard(league.id());
            for (int i = 0; i < leaderboard.size(); i++) {
                if (userId.equals(leaderboard.get(i).userId)) {
                    int position = i + 1;
                    if (position <= 3) {
                        unlocked += unlockIfMissing(userId, "top_3");
                    }
                    if (position == 1) {
                        unlocked += unlockIfMissing(userId, "league_leader");
                    }
                    break;
                }
            }
        }

        return unlocked;
    }

    /**
     * Computes the maximum streak of consecutive scored predictions with
     * points > 0 (not just the current trailing streak).
     */
    private int computeMaxStreak(List<Prediction> scoredSorted) {
        int maxStreak = 0;
        int currentStreak = 0;
        for (Prediction p : scoredSorted) {
            if (p.pointsAwarded() > 0) {
                currentStreak++;
                maxStreak = Math.max(maxStreak, currentStreak);
            } else {
                currentStreak = 0;
            }
        }
        return maxStreak;
    }

    /**
     * Dispatches UnlockAchievement if the user does not already have it.
     * Returns 1 if unlocked, 0 if already existed.
     */
    private int unlockIfMissing(String userId, String achievementKey) {
        if (userAchievementRepository.existsByUserIdAndKey(userId, achievementKey)) {
            return 0;
        }
        bus.handle(new UnlockAchievement(UUID.randomUUID().toString(), userId, achievementKey));
        return 1;
    }
}
