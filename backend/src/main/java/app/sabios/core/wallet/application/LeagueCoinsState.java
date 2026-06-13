package app.sabios.core.wallet.application;

/**
 * Port: tells the wallet context whether a league has the SabiCoins economy
 * enabled. Implemented in {@code infrastructure} by reading the {@code league}
 * bounded context.
 */
public interface LeagueCoinsState {

    /** True only if an existing league has coins explicitly enabled. */
    boolean coinsEnabled(String leagueId);
}
