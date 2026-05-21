package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.CustomizeLeague;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class CustomizeLeagueHandler implements CommandHandler<CustomizeLeague> {

    private final LeagueRepository repository;

    public CustomizeLeagueHandler(LeagueRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(CustomizeLeague command) {
        League league = repository.find(command.leagueId());
        league.customize(command);
        repository.save(league);
        return null;
    }
}
