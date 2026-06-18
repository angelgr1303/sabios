package app.sabios.core.wallet.infrastructure.listener.sync;

import app.sabios.core.prediction.application.query.MatchdayLeaderboardEntry;
import app.sabios.core.prediction.application.query.MatchdayLeaderboardQuery;
import app.sabios.core.prediction.domain.event.MatchdayScored;
import app.sabios.core.wallet.application.LeagueCoinsState;
import app.sabios.core.wallet.domain.command.CreditCoins;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.core.wallet.domain.model.streak.StreakRecord;
import app.sabios.core.wallet.domain.model.streak.StreakRecordRepository;
import app.sabios.core.wallet.infrastructure.config.MatchdayRankConfig;
import app.sabios.core.wallet.infrastructure.config.StreakConfig;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Awards the two per-matchday SabiCoins economy bonuses when a matchday is fully
 * scored (event {@link MatchdayScored}, C1):
 *
 * <ol>
 *   <li><b>Placement bonus</b> — for each coin-enabled league of the competition
 *       (C5), the top-3 of that league's matchday leaderboard (C2) earn
 *       {@code points * rate * posMult[position]}.</li>
 *   <li><b>Prediction streak</b> — for each user who placed at least one
 *       prediction that matchday in that league, advance/reset their
 *       {@link StreakRecord} and credit {@code base * min(streak, cap)}.</li>
 * </ol>
 *
 * <p>Runs AFTER_COMMIT in a fresh REQUIRES_NEW transaction so it cannot poison
 * the scoring transaction. Both bonuses credit via {@code CreditCoins} on the
 * bus (the sanctioned cross-command chaining path from a listener).</p>
 *
 * <p><b>Idempotency:</b> {@code MatchdayScored} legitimately re-fires after an
 * admin score correction. The event carries no token, so idempotency is owned by
 * the ledger: each credit uses {@code refId = "{leagueId}:{competition}:{matchday}:{userId}"}
 * — a given user gets each matchday's placement/streak bonus at most once. The
 * {@link StreakRecord} is also idempotent: re-recording the same matchday string
 * is a no-op, so a correction never double-advances a streak.</p>
 */
@Component
public class OnMatchdayScoredAwardCoinsSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnMatchdayScoredAwardCoinsSpringListener.class);

    private static final String REF_TYPE_RANK   = "matchday_rank";
    private static final String REF_TYPE_STREAK = "prediction_streak";

    /**
     * Matchdays may arrive as "MD3", "3", "Regular Season - 3", etc. We treat the
     * LAST run of digits as the ordinal used for consecutiveness ("MD2" -> 2).
     * Anything without a number is treated as ordinal -1 (never consecutive).
     */
    private static final Pattern TRAILING_NUMBER = Pattern.compile("(\\d+)(?!.*\\d)");

    private final CommandBus bus;
    private final LeagueCoinsState leagueCoins;
    private final MatchdayLeaderboardQuery leaderboard;
    private final StreakRecordRepository streaks;
    private final MatchdayRankConfig rankConfig;
    private final StreakConfig streakConfig;

    public OnMatchdayScoredAwardCoinsSpringListener(CommandBus bus,
                                                    LeagueCoinsState leagueCoins,
                                                    MatchdayLeaderboardQuery leaderboard,
                                                    StreakRecordRepository streaks,
                                                    MatchdayRankConfig rankConfig,
                                                    StreakConfig streakConfig) {
        this.bus = bus;
        this.leagueCoins = leagueCoins;
        this.leaderboard = leaderboard;
        this.streaks = streaks;
        this.rankConfig = rankConfig;
        this.streakConfig = streakConfig;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<MatchdayScored> event) {
        MatchdayScored scored = event.getDomainEvent();
        String competition = scored.competitionCode();
        String matchday = scored.matchday();
        if (competition == null || matchday == null) return;

        // Fan out only to coin-enabled leagues of this competition (C5, fail-closed).
        List<String> leagueIds = leagueCoins.coinLeaguesForCompetition(competition);
        if (leagueIds.isEmpty()) return;

        // Isolate each league AND each bonus phase: a failure (e.g. an optimistic
        // lock clash, or a malformed payload in one league's leaderboard) must not
        // abort the bonuses for the other leagues. Idempotency lets the next
        // MatchdayScored re-emission recover anything that threw here.
        for (String leagueId : leagueIds) {
            try {
                awardPlacement(leagueId, competition, matchday);
            } catch (RuntimeException e) {
                log.error("[coins] matchday-rank failed -- leagueId={}, comp={}, md={}",
                    leagueId, competition, matchday, e);
            }
            try {
                awardStreaks(leagueId, competition, matchday);
            } catch (RuntimeException e) {
                log.error("[coins] prediction-streak failed -- leagueId={}, comp={}, md={}",
                    leagueId, competition, matchday, e);
            }
        }
    }

    /** Top-3 placement bonus: points × rate × position multiplier. */
    private void awardPlacement(String leagueId, String competition, String matchday) {
        List<MatchdayLeaderboardEntry> entries = leaderboard.matchdayLeaderboard(leagueId, competition, matchday);
        int rate = rankConfig.rate();
        for (MatchdayLeaderboardEntry entry : entries) {
            int mult = rankConfig.multiplierFor(entry.position());
            if (mult <= 0) continue;                 // only top-3 positions pay
            int coins = entry.points() * rate * mult;
            if (coins <= 0) continue;                // skip zero/negative (e.g. 0 points)

            String refId = refId(leagueId, competition, matchday, entry.userId());
            bus.handle(new CreditCoins(
                entry.userId(), coins, CoinReason.MATCHDAY_RANK, REF_TYPE_RANK, refId
            ));
            log.info("[coins] matchday-rank credited -- userId={}, leagueId={}, comp={}, md={}, pos={}, points={}, coins={}",
                entry.userId(), leagueId, competition, matchday, entry.position(), entry.points(), coins);
        }
    }

    /** Per-user streak advance/reset + bonus, for everyone who predicted this matchday. */
    private void awardStreaks(String leagueId, String competition, String matchday) {
        int matchdayNumber = ordinalOf(matchday);
        List<String> users = leaderboard.usersWhoPredicted(leagueId, competition, matchday);
        for (String userId : users) {
            StreakRecord record = streaks.findFor(userId, leagueId, competition).orElse(null);
            if (record == null) {
                record = new StreakRecord(userId, leagueId, competition, matchday, 1);
            } else {
                record.recordMatchday(matchday, matchdayNumber, ordinalOf(record.lastMatchday()));
            }
            streaks.save(record);

            int coins = streakConfig.bonusFor(record.currentStreak());
            if (coins <= 0) continue;

            String refId = refId(leagueId, competition, matchday, userId);
            bus.handle(new CreditCoins(
                userId, coins, CoinReason.PREDICTION_STREAK, REF_TYPE_STREAK, refId
            ));
            log.info("[coins] prediction-streak credited -- userId={}, leagueId={}, comp={}, md={}, streak={}, coins={}",
                userId, leagueId, competition, matchday, record.currentStreak(), coins);
        }
    }

    private static String refId(String leagueId, String competition, String matchday, String userId) {
        return leagueId + ":" + competition + ":" + matchday + ":" + userId;
    }

    private static int ordinalOf(String matchday) {
        if (matchday == null) return -1;
        Matcher m = TRAILING_NUMBER.matcher(matchday);
        return m.find() ? Integer.parseInt(m.group(1)) : -1;
    }
}
