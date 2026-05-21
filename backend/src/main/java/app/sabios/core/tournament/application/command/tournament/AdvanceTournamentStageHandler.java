package app.sabios.core.tournament.application.command.tournament;

import app.sabios.core.tournament.domain.command.tournament.AdvanceTournamentStage;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class AdvanceTournamentStageHandler implements CommandHandler<AdvanceTournamentStage> {

    private final TournamentRepository repository;

    public AdvanceTournamentStageHandler(TournamentRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(AdvanceTournamentStage command) {
        Tournament tournament = repository.find(command.id());
        tournament.advanceStage(command);
        repository.save(tournament);
        return null;
    }
}
