package app.sabios.core.powerup.application;

/**
 * Read-port the power-up context uses to learn whether a given coin-spend
 * power-up may be bought in a league. The {@code League} aggregate lives in the
 * {@code league} bounded context; this port keeps the power-up logic free of a
 * direct compile-time edge while reading the cross-context configuration.
 *
 * <p>Mirrors {@link app.sabios.core.wallet.application.LeagueCoinsState} and
 * {@link app.sabios.core.prediction.application.LeagueCompetition} — a data-level
 * (id reference) read across contexts, never a JPA association.</p>
 *
 * <p><b>SAFETY — fail to ALLOWED (legacy):</b> a missing league, or a league
 * whose stored value is the legacy null/blank default, yields {@code true} (the
 * purchase is allowed). Every existing league keeps every power-up enabled until
 * its owner explicitly opts a type out.</p>
 */
public interface LeaguePurchaseConfig {

    /** True when {@code powerUpType} may be bought with coins in {@code leagueId}. */
    boolean isAllowed(String leagueId, String powerUpType);
}
