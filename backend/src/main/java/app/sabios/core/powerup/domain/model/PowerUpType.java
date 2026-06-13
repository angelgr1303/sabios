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
 * </ul>
 */
@Embeddable
@Access(AccessType.FIELD)
public class PowerUpType {

    public static final String SABOTAGE = "sabotage";
    public static final String SHIELD   = "shield";
    public static final String REPICK   = "repick";

    private static final List<String> VALUES = List.of(SABOTAGE, SHIELD, REPICK);

    @Column(name = "type", length = 16, nullable = false)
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

    public static PowerUpType of(String value) { return new PowerUpType(value); }
    public static PowerUpType sabotage()        { return new PowerUpType(SABOTAGE); }
    public static PowerUpType shield()          { return new PowerUpType(SHIELD); }
    public static PowerUpType repick()          { return new PowerUpType(REPICK); }

    public String value()      { return value; }
    public boolean isSabotage() { return SABOTAGE.equals(value); }
    public boolean isShield()   { return SHIELD.equals(value); }
    public boolean isRepick()   { return REPICK.equals(value); }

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
