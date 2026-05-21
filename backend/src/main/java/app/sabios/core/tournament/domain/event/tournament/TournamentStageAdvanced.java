package app.sabios.core.tournament.domain.event.tournament;

import app.sabios.core.tournament.domain.command.tournament.AdvanceTournamentStage;
import app.sabios.shared.ddd.DomainEvent;

public class TournamentStageAdvanced extends DomainEvent<AdvanceTournamentStage> {

    public TournamentStageAdvanced() {
        super();
    }

    public TournamentStageAdvanced(AdvanceTournamentStage command) {
        super(command);
    }
}
