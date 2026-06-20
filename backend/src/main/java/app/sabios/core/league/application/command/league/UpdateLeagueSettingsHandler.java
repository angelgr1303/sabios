package app.sabios.core.league.application.command.league;

import app.sabios.core.league.application.SeasonStartState;
import app.sabios.core.league.domain.command.UpdateLeagueSettings;
import app.sabios.core.league.domain.exception.SeasonAlreadyStartedException;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class UpdateLeagueSettingsHandler implements CommandHandler<UpdateLeagueSettings> {

    private final LeagueRepository repository;
    private final SeasonStartState seasonStart;

    public UpdateLeagueSettingsHandler(LeagueRepository repository, SeasonStartState seasonStart) {
        this.repository = repository;
        this.seasonStart = seasonStart;
    }

    @Override
    public Object handle(UpdateLeagueSettings command) {
        League league = repository.find(command.leagueId());

        // Season splits (tramos) are a pre-start-only setting: once the
        // competition has kicked off they are frozen so the per-tramo
        // leaderboards stay consistent. We reject before touching the aggregate
        // only when the requested split count actually differs from the current
        // one — a redundant save of the same value is harmless.
        if (command.splits() != null
            && command.splits() != league.splits()
            && seasonStart.started(league.competitionCode())) {
            throw new SeasonAlreadyStartedException(league.id());
        }

        league.updateSettings(command);
        repository.save(league);
        return null;
    }
}
