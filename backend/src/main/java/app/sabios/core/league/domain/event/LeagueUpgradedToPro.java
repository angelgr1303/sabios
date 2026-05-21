package app.sabios.core.league.domain.event;

import app.sabios.core.league.domain.command.UpgradeLeagueToPro;
import app.sabios.shared.ddd.DomainEvent;

public class LeagueUpgradedToPro extends DomainEvent<UpgradeLeagueToPro> {

    public LeagueUpgradedToPro() {
        super();
    }

    public LeagueUpgradedToPro(UpgradeLeagueToPro command) {
        super(command);
    }
}
