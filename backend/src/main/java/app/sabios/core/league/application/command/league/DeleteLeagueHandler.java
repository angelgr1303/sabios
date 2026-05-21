package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.DeleteLeague;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Owner-only league deletion.
 *
 * <p>Load → authorize (in aggregate) → remove → publish event.
 * Cross-context cleanup (memberships, predictions, entitlement, scoring rules,
 * checkout sessions) is performed by {@code AFTER_COMMIT} listeners on
 * {@link app.sabios.core.league.domain.event.LeagueDeleted}.</p>
 */
@Component
public class DeleteLeagueHandler implements CommandHandler<DeleteLeague> {

    private final LeagueRepository repository;

    public DeleteLeagueHandler(LeagueRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(DeleteLeague command) {
        League league = repository.find(command.leagueId());
        league.delete(command);
        repository.delete(league);
        return null;
    }
}
