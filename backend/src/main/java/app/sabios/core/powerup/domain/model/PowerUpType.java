package app.sabios.core.powerup.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object enumerating the kinds of power-up a user can buy with SabiCoins.
 *
 * <p>Per project conventions this is {@code @Embeddable} with {@code String}
 * constants — never a Java enum. New values can be added without a migration.
 *
 * <ul>
 *   <li>{@code sabotage} — change a league-mate's match prediction.</li>
 *   <li>{@code shield}   — protect your own prediction from sabotage.</li>
 *   <li>{@code repick}   — change your own MVP/scorer after the jornada started.</li>
 *   <li>{@code double_or_nothing} — stake double on your own match prop
 *       (mvp/cards/scorer): ×2 points on a hit, the coin cost is the stake.</li>
 *   <li>{@code spy}      — reveal a rival's pick before the match kicks off.</li>
 *   <li>{@code paid_place} — PLACE a match pick you forgot, into a LOCKED jornada,
 *       as long as that specific match has not kicked off yet (repesca). Reuses
 *       the {@code repick} cost; the usage carries the NEW prediction id +
 *       payload, created locked AFTER_COMMIT.</li>
 * </ul>
 */
@Embeddable
@Access(AccessType.FIELD)
public class PowerUpType {

    public static final String SABOTAGE          = "sabotage";
    public static final String SHIELD            = "shield";
    public static final String REPICK            = "repick";
    public static final String DOUBLE_OR_NOTHING = "double_or_nothing";
    public static final String SPY               = "spy";
    public static final String PAID_PLACE        = "paid_place";

    private static final List<String> VALUES =
        List.of(SABOTAGE, SHIELD, REPICK, DOUBLE_OR_NOTHING, SPY, PAID_PLACE);

    @Column(name = "type", length = 24, nullable = false)
    private String value;

    protected PowerUpType() {
        // Hibernate requires a no-arg ctor.
    }

    private PowerUpType(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid PowerUpType: " + value);
        }
        this.value = value;
    }

    public static PowerUpType of(String value)      { return new PowerUpType(value); }
    public static PowerUpType sabotage()            { return new PowerUpType(SABOTAGE); }
    public static PowerUpType shield()              { return new PowerUpType(SHIELD); }
    public static PowerUpType repick()              { return new PowerUpType(REPICK); }
    public static PowerUpType doubleOrNothing()     { return new PowerUpType(DOUBLE_OR_NOTHING); }
    public static PowerUpType spy()                 { return new PowerUpType(SPY); }
    public static PowerUpType paidPlace()           { return new PowerUpType(PAID_PLACE); }

    public String value()      { return value; }
    public boolean isSabotage()        { return SABOTAGE.equals(value); }
    public boolean isShield()          { return SHIELD.equals(value); }
    public boolean isRepick()          { return REPICK.equals(value); }
    public boolean isDoubleOrNothing() { return DOUBLE_OR_NOTHING.equals(value); }
    public boolean isSpy()             { return SPY.equals(value); }
    public boolean isPaidPlace()       { return PAID_PLACE.equals(value); }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof PowerUpType other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
