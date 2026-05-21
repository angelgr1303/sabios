package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.UpgradeLeagueToPro;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.infrastructure.config.TierConfig;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class UpgradeLeagueToProHandler implements CommandHandler<UpgradeLeagueToPro> {

    private final LeagueRepository repository;
    private final TierConfig tierConfig;

    public UpgradeLeagueToProHandler(LeagueRepository repository, TierConfig tierConfig) {
        this.repository = repository;
        this.tierConfig = tierConfig;
    }

    @Override
    public Object handle(UpgradeLeagueToPro command) {
        League league = repository.find(command.leagueId());
        league.upgradeToPro(command, tierConfig.proMaxMembers());
        repository.save(league);
        return null;
    }
}
