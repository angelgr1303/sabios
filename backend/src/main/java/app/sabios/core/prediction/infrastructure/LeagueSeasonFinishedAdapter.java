package app.sabios.core.prediction.infrastructure;

import app.sabios.core.league.application.LeagueSeasonState;
import app.sabios.core.prediction.application.LeagueSeasonFinished;
import org.springframework.stereotype.Component;

/**
 * Adapter of the prediction context's {@link LeagueSeasonFinished} read-port
 * onto the league context's {@link LeagueSeasonState} service. Fails open
 * (false) on any error so a data hiccup never freezes a live league.
 */
@Component
public class LeagueSeasonFinishedAdapter implements LeagueSeasonFinished {

    private final LeagueSeasonState seasonState;

    public LeagueSeasonFinishedAdapter(LeagueSeasonState seasonState) {
        this.seasonState = seasonState;
    }

    @Override
    public boolean finished(String leagueId) {
        try {
            return seasonState.seasonFinished(leagueId);
        } catch (RuntimeException e) {
            return false;
        }
    }
}
