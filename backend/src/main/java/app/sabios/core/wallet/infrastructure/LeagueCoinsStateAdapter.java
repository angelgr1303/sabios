package app.sabios.core.wallet.infrastructure;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.wallet.application.LeagueCoinsState;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;

/**
 * Reads the per-league {@code coinsEnabled} flag from the {@code league}
 * bounded context. Mirrors {@code LeagueReopenStateAdapter} — a data-level
 * (id reference) cross-context read, never a JPA association.
 *
 * <p><b>SAFETY — fail CLOSED:</b> a missing league yields {@code false}
 * (coins off). The only path to {@code true} is an existing league whose
 * owner explicitly enabled coins.</p>
 */
@Component
public class LeagueCoinsStateAdapter implements LeagueCoinsState {

    private final LeagueRepository leagues;

    public LeagueCoinsStateAdapter(LeagueRepository leagues) {
        this.leagues = leagues;
    }

    @Override
    public boolean coinsEnabled(String leagueId) {
        return leagues.findBy(leagueId).map(League::coinsEnabled).orElse(false);
    }

    /**
     * C5 — leagues of {@code competitionCode} with coins enabled. Mirrors
     * {@code LeaguesForCompetitionAdapter} (a data-level read over the league
     * repo) but adds the {@code coinsEnabled} predicate so the wallet listeners
     * never fan out to coin-disabled leagues. Fail-closed on a blank competition.
     */
    @Override
    public List<String> coinLeaguesForCompetition(String competitionCode) {
        if (competitionCode == null || competitionCode.isBlank()) {
            return List.of();
        }
        return leagues.all().stream()
            .filter(League::coinsEnabled)
            .filter(l -> Objects.equals(l.competitionCode(), competitionCode))
            .map(League::id)
            .toList();
    }
}
