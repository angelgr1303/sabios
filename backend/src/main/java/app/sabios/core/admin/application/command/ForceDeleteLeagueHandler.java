package app.sabios.core.admin.application.command;

import app.sabios.core.admin.domain.command.ForceDeleteLeague;
import app.sabios.core.league.domain.command.DeleteLeague;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Admin force-delete bypassing the {@code League.delete} owner check by
 * dispatching the underlying {@link DeleteLeague} with the league's own owner
 * id as the requester. Cross-context cleanup (memberships, predictions,
 * entitlement, checkout sessions) still runs via the existing
 * {@code LeagueDeleted} listeners.
 */
@Component
public class ForceDeleteLeagueHandler implements CommandHandler<ForceDeleteLeague> {

    private final LeagueRepository repository;

    public ForceDeleteLeagueHandler(LeagueRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(ForceDeleteLeague command) {
        League league = repository.find(command.leagueId());
        DeleteLeague underlying = new DeleteLeague(league.id(), league.ownerUserId());
        league.delete(underlying);
        repository.delete(league);
        return league.id();
    }
}
