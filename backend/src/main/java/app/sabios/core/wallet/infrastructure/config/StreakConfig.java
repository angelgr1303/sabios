package app.sabios.core.wallet.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * App-level config for the prediction-streak coin bonus.
 *
 * <p>Bonus: {@code base * min(currentStreak, cap)}. Defaults base=10, cap=5
 * (i.e. the bonus saturates at 50 coins). Tunable via {@code app.coins.streak.*}.
 * Uniform across all leagues.</p>
 */
@Component
public class StreakConfig {

    @Value("${app.coins.streak.base:10}")
    private int base;

    @Value("${app.coins.streak.cap:5}")
    private int cap;

    public int base() { return base; }
    public int cap()  { return cap; }

    /** Coin bonus for a given current streak length. */
    public int bonusFor(int currentStreak) {
        return base * Math.min(currentStreak, cap);
    }
}
