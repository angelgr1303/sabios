package app.sabios.core.wallet.infrastructure.config;

import app.sabios.core.prediction.domain.model.PredictionType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Fixed SabiCoins rewards granted when a prediction is scored with a positive
 * point total.
 *
 * <p><b>IMPORTANT — APP-LEVEL CONSTANTS, NOT PER-LEAGUE TUNABLE.</b> These
 * amounts are intentionally global app config, bound from
 * {@code app.coins.reward.*} in {@code application.properties} (overridable per
 * environment via env vars). A league owner can only toggle whether coins are
 * earned at all ({@code League.coinsEnabled()}); they can NEVER change how many
 * coins a reward is worth. Keeping the economy uniform across leagues is a
 * deliberate design choice — do not add per-league overrides here.</p>
 *
 * <p>Rewards are bucketed by prediction "family", not by exact type:
 * <ul>
 *   <li>{@code match_exact}  → {@code matchExact}</li>
 *   <li>{@code match_mvp}    → {@code matchMvp}</li>
 *   <li>{@code match_scorer} → {@code matchScorer}</li>
 *   <li>{@code match_assister} → {@code matchAssister}</li>
 *   <li>{@code match_cards}  → {@code matchCards}</li>
 *   <li>all global/tournament-wide types → {@code globalCorrect}</li>
 *   <li>anything unmapped → {@code default}</li>
 * </ul>
 */
@Component
public class CoinRewardConfig {

    @Value("${app.coins.reward.matchExact}")
    private int matchExact;

    /** Reward for a match_exact pick that got only the 1X2 outcome right (not the
     *  exact score). Lower than {@link #matchExact}. */
    @Value("${app.coins.reward.matchOutcome:5}")
    private int matchOutcome;

    @Value("${app.coins.reward.matchMvp}")
    private int matchMvp;

    @Value("${app.coins.reward.matchScorer}")
    private int matchScorer;

    @Value("${app.coins.reward.matchAssister}")
    private int matchAssister;

    @Value("${app.coins.reward.matchCards}")
    private int matchCards;

    @Value("${app.coins.reward.globalCorrect}")
    private int globalCorrect;

    @Value("${app.coins.reward.default}")
    private int defaultReward;

    /** Coins granted for watching one rewarded video ad. A small teaser vs packs. */
    @Value("${app.coins.reward.video:15}")
    private int videoReward;

    /** Max rewarded videos a user can cash in per calendar day (app timezone). */
    @Value("${app.coins.reward.video-daily-cap:3}")
    private int videoDailyCap;

    /**
     * Resolves the coin reward for a given prediction {@code type} string
     * (a {@link PredictionType} constant value). Per-match types map to their
     * dedicated bucket; everything else falls into {@code globalCorrect}.
     */
    public int rewardFor(String type) {
        if (type == null) return defaultReward;
        return switch (type) {
            case PredictionType.MATCH_EXACT  -> matchExact;
            case PredictionType.MATCH_MVP    -> matchMvp;
            case PredictionType.MATCH_SCORER -> matchScorer;
            case PredictionType.MATCH_ASSISTER -> matchAssister;
            case PredictionType.MATCH_CARDS  -> matchCards;
            // All tournament-wide / global predictions share one reward bucket.
            case PredictionType.GROUP_WINNER,
                 PredictionType.TOURNAMENT_WINNER,
                 PredictionType.TOP_SCORER,
                 PredictionType.FINAL_MATCHUP,
                 PredictionType.TOP_SCORER_TEAM,
                 PredictionType.MVP,
                 PredictionType.GOLDEN_GLOVE,
                 PredictionType.BEST_YOUNG_PLAYER,
                 PredictionType.TOP_ASSISTER,
                 PredictionType.GROUP_THIRD,
                 PredictionType.SEMIFINALISTS,
                 PredictionType.THIRD_PLACE,
                 PredictionType.SILVER_BALL,
                 PredictionType.FINAL_SCORE,
                 // Globales de temporada de las ligas de club (pivote LaLiga/CL):
                 // sin estos cases caian al bucket default (5 coins) en vez de
                 // pagar como global acertado.
                 PredictionType.LEAGUE_WINNER,
                 PredictionType.LEAGUE_RUNNER_UP,
                 PredictionType.LEAGUE_THIRD,
                 PredictionType.LEAGUE_EUROPA,
                 PredictionType.LEAGUE_CONFERENCE,
                 PredictionType.LEAGUE_RELEGATION,
                 PredictionType.LEAGUE_TABLE,
                 PredictionType.COACH_SACKED,
                 PredictionType.MONTH_MVP -> globalCorrect;
            default -> defaultReward;
        };
    }

    public int matchExact()    { return matchExact; }
    public int matchOutcome()  { return matchOutcome; }
    public int matchMvp()      { return matchMvp; }
    public int matchScorer()   { return matchScorer; }
    public int matchAssister() { return matchAssister; }
    public int matchCards()    { return matchCards; }
    public int globalCorrect() { return globalCorrect; }
    public int defaultReward() { return defaultReward; }
    public int videoReward()   { return videoReward; }
    public int videoDailyCap() { return videoDailyCap; }
}
