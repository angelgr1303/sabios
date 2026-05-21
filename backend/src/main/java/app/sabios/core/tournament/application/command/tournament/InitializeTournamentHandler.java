package app.sabios.core.tournament.application.command.tournament;

import app.sabios.core.tournament.domain.command.tournament.InitializeTournament;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class InitializeTournamentHandler implements CommandHandler<InitializeTournament> {

    private final TournamentRepository repository;

    public InitializeTournamentHandler(TournamentRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(InitializeTournament command) {
        Tournament tournament = new Tournament(command);
        repository.save(tournament);
        return null;
    }
}
