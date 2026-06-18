package app.sabios.core.wallet.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * App-level config for the per-matchday placement coin bonus.
 *
 * <p>Formula: {@code coins = entry.points * rate * posMult[position]} for the
 * top-3 of a coin-enabled league's matchday leaderboard. Position multipliers
 * default 1st=3, 2nd=2, 3rd=1 and are tunable via {@code app.coins.matchday-rank.*}.
 * Uniform across all leagues (a league owner only toggles whether coins exist).</p>
 */
@Component
public class MatchdayRankConfig {

    @Value("${app.coins.matchday-rank.rate:1}")
    private int rate;

    @Value("${app.coins.matchday-rank.mult-1:3}")
    private int mult1;

    @Value("${app.coins.matchday-rank.mult-2:2}")
    private int mult2;

    @Value("${app.coins.matchday-rank.mult-3:1}")
    private int mult3;

    public int rate() { return rate; }

    /** Position multiplier for a 1-based leaderboard position; 0 for positions &gt; 3. */
    public int multiplierFor(int position) {
        return switch (position) {
            case 1 -> mult1;
            case 2 -> mult2;
            case 3 -> mult3;
            default -> 0;
        };
    }
}
