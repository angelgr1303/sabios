package app.sabios.core.tournament.domain.event.tournament;

import app.sabios.core.tournament.domain.command.tournament.InitializeTournament;
import app.sabios.shared.ddd.DomainEvent;

public class TournamentInitialized extends DomainEvent<InitializeTournament> {

    public TournamentInitialized() {
        super();
    }

    public TournamentInitialized(InitializeTournament command) {
        super(command);
    }
}
