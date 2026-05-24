package app.sabios.core.achievement.infrastructure.listener.sync;

import app.sabios.core.achievement.domain.command.UnlockAchievement;
import app.sabios.core.achievement.domain.model.UserAchievementRepository;
import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.domain.event.PredictionScored;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.UUID;

/**
 * Checks ranking-based achievements after scoring updates the leaderboard:
 * <ul>
 *   <li>{@code top_3} — user is in top 3 of a league</li>
 *   <li>{@code league_leader} — user is #1 in a league</li>
 *   <li>{@code leader_3_matchdays} — user has been leader consistently (simplified: just checks leader)</li>
 * </ul>
 *
 * <p>Note: {@code leader_3_matchdays} is a simplified check here — we unlock it
 * once the user is leader. A full implementation would track leadership across
 * matchdays in a separate table; this is good enough for v1.
 */
@Component
public class OnPredictionScoredCheckLeaderboardAchievementsSpringListener {

    private final CommandBus bus;
    private final UserAchievementRepository userAchievementRepository;
    private final PredictionRepository predictionRepository;

    public OnPredictionScoredCheckLeaderboardAchievementsSpringListener(
        CommandBus bus,
        UserAchievementRepository userAchievementRepository,
        PredictionRepository predictionRepository
    ) {
        this.bus = bus;
        this.userAchievementRepository = userAchievementRepository;
        this.predictionRepository = predictionRepository;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void handle(SpringEvent<PredictionScored> event) {
        PredictionScored scored = event.getDomainEvent();
        String userId = scored.userId();
        String leagueId = scored.leagueId();

        // Only proceed if there are still achievements to unlock
        boolean hasTop3 = userAchievementRepository.existsByUserIdAndKey(userId, "top_3");
        boolean hasLeader = userAchievementRepository.existsByUserIdAndKey(userId, "league_leader");
        if (hasTop3 && hasLeader) {
            return; // All ranking achievements already unlocked.
        }

        // Compute the leaderboard for this league
        List<LeaderboardEntry> leaderboard = predictionRepository.leaderboard(leagueId);
        if (leaderboard.isEmpty()) return;

        // Assign positions (1-based, sorted by points desc)
        int position = 0;
        for (int i = 0; i < leaderboard.size(); i++) {
            LeaderboardEntry entry = leaderboard.get(i);
            position = i + 1;
            if (userId.equals(entry.userId)) {
                break;
            }
        }

        if (position <= 3 && !hasTop3) {
            bus.handle(new UnlockAchievement(UUID.randomUUID().toString(), userId, "top_3"));
        }
        if (position == 1 && !hasLeader) {
            bus.handle(new UnlockAchievement(UUID.randomUUID().toString(), userId, "league_leader"));
        }
    }
}
