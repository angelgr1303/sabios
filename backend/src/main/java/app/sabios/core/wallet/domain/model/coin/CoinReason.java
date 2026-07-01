package app.sabios.core.wallet.domain.model.coin;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object describing WHY a coin ledger movement happened.
 *
 * <p>Per project conventions this is {@code @Embeddable} with {@code String}
 * constants — never a Java enum. New reasons can be added without a migration.
 */
@Embeddable
@Access(AccessType.FIELD)
public class CoinReason {

    public static final String PREDICTION_REWARD          = "prediction_reward";
    public static final String PURCHASE                   = "purchase";
    public static final String POWERUP_SABOTAGE           = "powerup_sabotage";
    public static final String POWERUP_SHIELD             = "powerup_shield";
    public static final String POWERUP_REPICK             = "powerup_repick";
    public static final String ADMIN_ADJUST               = "admin_adjust";
    public static final String MATCHDAY_RANK              = "matchday_rank";
    public static final String PREDICTION_STREAK          = "prediction_streak";
    public static final String POWERUP_DOUBLE_OR_NOTHING  = "powerup_double_or_nothing";
    public static final String POWERUP_SPY                = "powerup_spy";
    public static final String REWARD_VIDEO               = "reward_video";

    private static final List<String> VALUES = List.of(
        PREDICTION_REWARD, PURCHASE, POWERUP_SABOTAGE, POWERUP_SHIELD, POWERUP_REPICK, ADMIN_ADJUST,
        MATCHDAY_RANK, PREDICTION_STREAK, POWERUP_DOUBLE_OR_NOTHING, POWERUP_SPY, REWARD_VIDEO
    );

    @Column(name = "reason", length = 32, nullable = false)
    private String value;

    protected CoinReason() {
        // Hibernate requires a no-arg ctor.
    }

    private CoinReason(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid CoinReason: " + value);
        }
        this.value = value;
    }

    public static CoinReason predictionReward() { return new CoinReason(PREDICTION_REWARD); }
    public static CoinReason purchase()         { return new CoinReason(PURCHASE); }
    public static CoinReason powerupSabotage()  { return new CoinReason(POWERUP_SABOTAGE); }
    public static CoinReason powerupShield()    { return new CoinReason(POWERUP_SHIELD); }
    public static CoinReason powerupRepick()    { return new CoinReason(POWERUP_REPICK); }
    public static CoinReason adminAdjust()      { return new CoinReason(ADMIN_ADJUST); }
    public static CoinReason matchdayRank()     { return new CoinReason(MATCHDAY_RANK); }
    public static CoinReason predictionStreak() { return new CoinReason(PREDICTION_STREAK); }
    public static CoinReason powerupDoubleOrNothing() { return new CoinReason(POWERUP_DOUBLE_OR_NOTHING); }
    public static CoinReason powerupSpy()       { return new CoinReason(POWERUP_SPY); }
    public static CoinReason rewardVideo()      { return new CoinReason(REWARD_VIDEO); }

    public static CoinReason of(String value) { return new CoinReason(value); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof CoinReason other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
