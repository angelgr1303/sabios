package app.sabios.core.tournament.domain.model.team;

import java.util.List;
import java.util.Optional;

/**
 * Domain repository for {@link Team}.
 */
public interface TeamRepository {

    Team save(Team team);

    Team find(String id);

    Optional<Team> findBy(String id);

    Optional<Team> findByExternalId(Integer externalId);

    Optional<Team> findByCode(String code);

    List<Team> findByGroup(String groupKey);

    List<Team> all();
}
