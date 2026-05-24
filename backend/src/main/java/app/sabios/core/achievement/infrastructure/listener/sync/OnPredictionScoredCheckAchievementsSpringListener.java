package app.sabios.core.achievement.infrastructure.listener.sync;

import app.sabios.core.achievement.domain.command.UnlockAchievement;
import app.sabios.core.achievement.domain.model.UserAchievementRepository;
import app.sabios.core.prediction.domain.event.PredictionScored;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/**
 * Checks scoring-based achievements when a prediction is scored:
 * <ul>
 *   <li>{@code streak_3}, {@code streak_5}, {@code streak_10} — consecutive correct predictions</li>
 *   <li>{@code first_exact_score} — first time scoring points on a match_exact</li>
 *   <li>{@code first_pichichi} — first time scoring points on top_scorer</li>
 *   <li>{@code first_tournament_winner} — first time scoring points on tournament_winner</li>
 * </ul>
 */
@Component
public class OnPredictionScoredCheckAchievementsSpringListener {

    private final CommandBus bus;
    private final UserAchievementRepository userAchievementRepository;
    private final PredictionRepository predictionRepository;

    public OnPredictionScoredCheckAchievementsSpringListener(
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
        int points = scored.pointsAwarded();

        if (points <= 0) {
            return; // No achievement on zero-point scoring.
        }

        // Check type-specific milestones
        checkTypeMilestones(scored.predictionId(), userId);

        // Check streaks
        checkStreaks(userId, leagueId);
    }

    private void checkTypeMilestones(String predictionId, String userId) {
        Prediction prediction = predictionRepository.findBy(predictionId).orElse(null);
        if (prediction == null) return;

        String typeValue = prediction.type().value();

        if (PredictionType.MATCH_EXACT.equals(typeValue)) {
            unlockIfMissing(userId, "first_exact_score");
        } else if (PredictionType.TOP_SCORER.equals(typeValue)) {
            unlockIfMissing(userId, "first_pichichi");
        } else if (PredictionType.TOURNAMENT_WINNER.equals(typeValue)) {
            unlockIfMissing(userId, "first_tournament_winner");
        }
    }

    private void checkStreaks(String userId, String leagueId) {
        // Get all scored predictions for this user in this league, sorted by score time
        List<Prediction> scored = predictionRepository.findByUserAndLeague(userId, leagueId)
            .stream()
            .filter(Prediction::isScored)
            .sorted(Comparator.comparing(Prediction::scoredAt))
            .toList();

        // Count current streak (consecutive predictions with points > 0 from the end)
        int currentStreak = 0;
        for (int i = scored.size() - 1; i >= 0; i--) {
            if (scored.get(i).pointsAwarded() > 0) {
                currentStreak++;
            } else {
                break;
            }
        }

        if (currentStreak >= 3) {
            unlockIfMissing(userId, "streak_3");
        }
        if (currentStreak >= 5) {
            unlockIfMissing(userId, "streak_5");
        }
        if (currentStreak >= 10) {
            unlockIfMissing(userId, "streak_10");
        }
    }

    private void unlockIfMissing(String userId, String achievementKey) {
        if (!userAchievementRepository.existsByUserIdAndKey(userId, achievementKey)) {
            bus.handle(new UnlockAchievement(UUID.randomUUID().toString(), userId, achievementKey));
        }
    }
}
