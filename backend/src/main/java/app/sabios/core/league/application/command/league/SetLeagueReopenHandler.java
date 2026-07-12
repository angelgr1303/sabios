package app.sabios.core.league.application.command.league;

import app.sabios.core.league.application.LeagueSeasonState;
import app.sabios.core.league.domain.command.SetLeagueReopen;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueReopenScope;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Loads the league, dispatches to the matching aggregate method by scope, saves.
 * Owner + PLATINUM authorization and the no-op-when-unchanged guard all live in
 * the aggregate (see {@link League#setGlobalsReopened} / {@link League#setGroupsReopened}).
 */
@Component
public class SetLeagueReopenHandler implements CommandHandler<SetLeagueReopen> {

    private final LeagueRepository repository;
    private final LeagueSeasonState seasonState;

    public SetLeagueReopenHandler(LeagueRepository repository, LeagueSeasonState seasonState) {
        this.repository = repository;
        this.seasonState = seasonState;
    }

    @Override
    public Object handle(SetLeagueReopen command) {
        League league = repository.find(command.leagueId());
        // Liga archivada: reabrir predicciones de una temporada terminada dejaría
        // "jugar" sobre resultados ya conocidos.
        if (seasonState.seasonFinished(league)) {
            throw new IllegalStateException("La temporada de esta liga ha terminado: no se pueden reabrir predicciones.");
        }
        switch (command.scope()) {
            case LeagueReopenScope.GLOBALS ->
                league.setGlobalsReopened(command.reopened(), command.requesterUserId());
            case LeagueReopenScope.GROUPS ->
                league.setGroupsReopened(command.reopened(), command.requesterUserId());
            default -> throw new IllegalArgumentException("Unknown reopen scope: " + command.scope());
        }
        repository.save(league);
        return null;
    }
}
