package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.UpdateLeagueSettings;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class UpdateLeagueSettingsHandler implements CommandHandler<UpdateLeagueSettings> {

    private final LeagueRepository repository;

    public UpdateLeagueSettingsHandler(LeagueRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(UpdateLeagueSettings command) {
        League league = repository.find(command.leagueId());
        league.updateSettings(command);
        repository.save(league);
        return null;
    }
}
