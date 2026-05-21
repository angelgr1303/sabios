package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.RenameLeague;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class RenameLeagueHandler implements CommandHandler<RenameLeague> {

    private final LeagueRepository repository;

    public RenameLeagueHandler(LeagueRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(RenameLeague command) {
        League league = repository.find(command.leagueId());
        league.rename(command);
        repository.save(league);
        return null;
    }
}
