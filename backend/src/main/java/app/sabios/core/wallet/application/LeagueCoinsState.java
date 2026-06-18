package app.sabios.core.wallet.application;

import java.util.List;

/**
 * Port: tells the wallet context whether a league has the SabiCoins economy
 * enabled. Implemented in {@code infrastructure} by reading the {@code league}
 * bounded context.
 */
public interface LeagueCoinsState {

    /** True only if an existing league has coins explicitly enabled. */
    boolean coinsEnabled(String leagueId);

    /**
     * C5 — ids of the leagues that belong to {@code competitionCode} AND have the
     * SabiCoins economy enabled. Consumed by the matchday-rank / streak coin
     * listeners to fan out the per-matchday rewards only to coin-enabled leagues.
     *
     * <p>Fail-closed: a null/blank competition code yields an empty list.
     */
    List<String> coinLeaguesForCompetition(String competitionCode);
}
