package app.sabios.core.powerup.infrastructure.config;

import app.sabios.core.powerup.domain.model.PowerUpType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * SabiCoins cost + caps for power-ups, bound from {@code app.powerup.*} in
 * {@code application.properties} (overridable per environment via env vars).
 *
 * <p><b>APP-LEVEL CONSTANTS, NOT PER-LEAGUE TUNABLE</b> — mirrors
 * {@code CoinRewardConfig}: a league owner can only toggle whether coins exist at
 * all ({@code League.coinsEnabled()}), never the prices.</p>
 */
@Component
public class PowerUpCostConfig {

    @Value("${app.powerup.cost.sabotage}")
    private int sabotage;

    @Value("${app.powerup.cost.shield}")
    private int shield;

    @Value("${app.powerup.cost.repick}")
    private int repick;

    @Value("${app.powerup.cost.double-or-nothing}")
    private int doubleOrNothing;

    @Value("${app.powerup.cost.spy}")
    private int spy;

    @Value("${app.powerup.cap.sabotage-per-actor-per-matchday}")
    private int sabotageCapPerActorPerMatchday;

    @Value("${app.powerup.cooldown-seconds}")
    private int cooldownSeconds;

    /** Cost for a given {@link PowerUpType} string constant. */
    public int costFor(String type) {
        return switch (type) {
            case PowerUpType.SABOTAGE          -> sabotage;
            case PowerUpType.SHIELD            -> shield;
            case PowerUpType.REPICK            -> repick;
            // paid_place (repesca) reuses the repick price — same "buy your way past
            // the jornada lock for one match" economics.
            case PowerUpType.PAID_PLACE        -> repick;
            case PowerUpType.DOUBLE_OR_NOTHING -> doubleOrNothing;
            case PowerUpType.SPY               -> spy;
            default -> throw new IllegalArgumentException("No cost for power-up type: " + type);
        };
    }

    public int sabotage()                       { return sabotage; }
    public int shield()                         { return shield; }
    public int repick()                         { return repick; }
    public int doubleOrNothing()                { return doubleOrNothing; }
    public int spy()                            { return spy; }
    public int sabotageCapPerActorPerMatchday() { return sabotageCapPerActorPerMatchday; }
    public int cooldownSeconds()                { return cooldownSeconds; }
}
