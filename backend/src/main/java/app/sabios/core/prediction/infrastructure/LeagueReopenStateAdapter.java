package app.sabios.core.prediction.infrastructure;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.application.LeagueReopenState;
import org.springframework.stereotype.Component;

/**
 * Reads the per-league reopen flags from the {@code league} bounded context.
 *
 * <p>This mirrors {@code OnMatchFinishedNotifyLeaguesSpringListener}, which also
 * reaches into {@link LeagueRepository} from prediction.infrastructure — a
 * data-level (id reference) read across contexts, never a JPA association.</p>
 *
 * <p><b>SAFETY — fail CLOSED:</b> a missing league yields {@code false}
 * (locked). The only path to {@code true} is an existing league whose owner
 * explicitly set the flag.</p>
 */
@Component
public class LeagueReopenStateAdapter implements LeagueReopenState {

    private final LeagueRepository leagues;

    public LeagueReopenStateAdapter(LeagueRepository leagues) {
        this.leagues = leagues;
    }

    @Override
    public boolean globalsReopened(String leagueId) {
        return leagues.findBy(leagueId).map(League::globalsReopened).orElse(false);
    }

    @Override
    public boolean groupsReopened(String leagueId) {
        return leagues.findBy(leagueId).map(League::groupsReopened).orElse(false);
    }
}
