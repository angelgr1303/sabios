package app.sabios.core.admin.application.command;

import app.sabios.core.admin.domain.command.SetLeagueTier;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.core.league.infrastructure.config.TierConfig;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Admin tier flip. Recomputes {@code maxMembers} from {@link TierConfig} and
 * delegates to {@code League.applyAdminTier} so the aggregate stays in charge
 * of the state transition and event publishing.
 */
@Component
public class SetLeagueTierHandler implements CommandHandler<SetLeagueTier> {

    private final LeagueRepository repository;
    private final TierConfig tierConfig;

    public SetLeagueTierHandler(LeagueRepository repository, TierConfig tierConfig) {
        this.repository = repository;
        this.tierConfig = tierConfig;
    }

    @Override
    public Object handle(SetLeagueTier command) {
        League league = repository.find(command.leagueId());
        LeagueTier next = LeagueTier.of(command.tier());
        league.applyAdminTier(next, tierConfig.maxMembersFor(next));
        repository.save(league);
        return league.id();
    }
}
