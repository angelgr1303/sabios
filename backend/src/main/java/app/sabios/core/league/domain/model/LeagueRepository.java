package app.sabios.core.league.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link League}.
 *
 * <p>Handlers depend only on this interface; the Hibernate implementation
 * lives in {@code core.league.infrastructure.domain.model}.</p>
 */
public interface LeagueRepository {

    League save(League league);

    void delete(League league);

    League find(String id);

    Optional<League> findBy(String id);

    Optional<League> findByInviteCode(String inviteCode);

    List<League> findByOwner(String ownerUserId);

    List<League> findAllForUser(String userId);

    List<League> all();
}
