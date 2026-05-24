package app.sabios.core.achievement.infrastructure.listener.sync;

import app.sabios.core.achievement.domain.command.UnlockAchievement;
import app.sabios.core.achievement.domain.model.UserAchievementRepository;
import app.sabios.core.prediction.domain.event.PredictionPlaced;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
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
 * Checks placement-based achievements when a prediction is placed:
 * <ul>
 *   <li>{@code first_prediction} — first ever prediction</li>
 *   <li>{@code all_groups_predicted} — all 12 groups predicted in a league</li>
 *   <li>{@code all_matches_predicted} — all available matches predicted in a league</li>
 * </ul>
 */
@Component
public class OnPredictionPlacedCheckAchievementsSpringListener {

    private final CommandBus bus;
    private final UserAchievementRepository userAchievementRepository;
    private final PredictionRepository predictionRepository;
    private final MatchRepository matchRepository;

    public OnPredictionPlacedCheckAchievementsSpringListener(
        CommandBus bus,
        UserAchievementRepository userAchievementRepository,
        PredictionRepository predictionRepository,
        MatchRepository matchRepository
    ) {
        this.bus = bus;
        this.userAchievementRepository = userAchievementRepository;
        this.predictionRepository = predictionRepository;
        this.matchRepository = matchRepository;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void handle(SpringEvent<PredictionPlaced> event) {
        String userId = event.getDomainEvent().command().userId();
        String leagueId = event.getDomainEvent().command().leagueId();

        // first_prediction — always check (cheap boolean check)
        if (!userAchievementRepository.existsByUserIdAndKey(userId, "first_prediction")) {
            bus.handle(new UnlockAchievement(UUID.randomUUID().toString(), userId, "first_prediction"));
        }

        // all_groups_predicted — user has group_winner predictions for all 12 groups
        checkAllGroupsPredicted(userId, leagueId);

        // all_matches_predicted — user has match_exact for every available match
        checkAllMatchesPredicted(userId, leagueId);
    }

    private void checkAllGroupsPredicted(String userId, String leagueId) {
        if (userAchievementRepository.existsByUserIdAndKey(userId, "all_groups_predicted")) {
            return;
        }
        List<Prediction> groupPredictions = predictionRepository.findByLeagueAndUserAndType(
            leagueId, userId, PredictionType.GROUP_WINNER);
        // World Cup 2026 has 12 groups (A–L)
        if (groupPredictions.size() >= 12) {
            bus.handle(new UnlockAchievement(UUID.randomUUID().toString(), userId, "all_groups_predicted"));
        }
    }

    private void checkAllMatchesPredicted(String userId, String leagueId) {
        if (userAchievementRepository.existsByUserIdAndKey(userId, "all_matches_predicted")) {
            return;
        }
        List<Prediction> matchPredictions = predictionRepository.findByLeagueAndUserAndType(
            leagueId, userId, PredictionType.MATCH_EXACT);
        int totalMatches = matchRepository.all().size();
        if (totalMatches > 0 && matchPredictions.size() >= totalMatches) {
            bus.handle(new UnlockAchievement(UUID.randomUUID().toString(), userId, "all_matches_predicted"));
        }
    }
}
