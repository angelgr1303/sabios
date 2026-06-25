package app.sabios.core.admin.application.service;

import app.sabios.core.admin.application.query.AdminStatsView;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.core.league.infrastructure.config.TierConfig;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.payment.domain.model.CheckoutStatus;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

/**
 * Aggregates KPI counts for the admin dashboard via lightweight
 * {@code SELECT COUNT(...)} queries on every repo — no entity graphs loaded.
 *
 * <p>Revenue (in cents) is computed as
 * {@code (proLeagueCount × proPriceCents) + (platinumLeagueCount × platinumPriceCents)}
 * which is an upper bound: it assumes every paid league was paid for at the
 * CURRENT tier price. Until
 * the audit-log table ships we can't tell the difference between an admin
 * manual flip and a real Stripe completion.</p>
 */
@Service
public class AdminStatsService {

    private final UserRepository userRepository;
    private final LeagueRepository leagueRepository;
    private final PredictionRepository predictionRepository;
    private final CheckoutSessionRepository checkoutSessionRepository;
    private final TierConfig tierConfig;

    public AdminStatsService(
        UserRepository userRepository,
        LeagueRepository leagueRepository,
        PredictionRepository predictionRepository,
        CheckoutSessionRepository checkoutSessionRepository,
        TierConfig tierConfig
    ) {
        this.userRepository = userRepository;
        this.leagueRepository = leagueRepository;
        this.predictionRepository = predictionRepository;
        this.checkoutSessionRepository = checkoutSessionRepository;
        this.tierConfig = tierConfig;
    }

    public AdminStatsView compute() {
        LocalDateTime weekAgo = LocalDateTime.now().minusDays(7);

        long totalUsers = userRepository.countActive();
        long deletedUsers = userRepository.countAnonymized();
        long verifiedUsers = userRepository.countVerified();
        long paidUsers = leagueRepository.countDistinctOwnersWithPaidLeague();
        long last7DaysSignups = userRepository.countCreatedSince(weekAgo);

        long totalLeagues = leagueRepository.count();
        long freeLeagues = leagueRepository.countByTier(LeagueTier.FREE);
        long proLeagues = leagueRepository.countByTier(LeagueTier.PRO);
        long platinumLeagues = leagueRepository.countByTier(LeagueTier.PLATINUM);

        long totalPredictions = predictionRepository.count();

        long totalCheckouts = checkoutSessionRepository.count();
        long completedCheckouts = checkoutSessionRepository.countByStatus(CheckoutStatus.COMPLETED);
        long last7DaysPaidConversions = checkoutSessionRepository.countCompletedSince(weekAgo);

        long totalRevenueCents = checkoutSessionRepository.sumRevenueFromCompleted(
            tierConfig.proPriceCents(), tierConfig.platinumPriceCents()
        );

        return new AdminStatsView(
            totalUsers,
            deletedUsers,
            verifiedUsers,
            paidUsers,
            totalLeagues,
            freeLeagues,
            proLeagues,
            platinumLeagues,
            totalPredictions,
            totalCheckouts,
            completedCheckouts,
            totalRevenueCents,
            last7DaysSignups,
            last7DaysPaidConversions
        );
    }
}
