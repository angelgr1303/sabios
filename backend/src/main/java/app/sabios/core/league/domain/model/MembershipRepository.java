package app.sabios.core.league.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link Membership}.
 */
public interface MembershipRepository {

    Membership save(Membership membership);

    Membership find(String id);

    Optional<Membership> findBy(String id);

    List<Membership> findActiveByLeague(String leagueId);

    Optional<Membership> findByLeagueAndUser(String leagueId, String userId);

    long countActiveByLeague(String leagueId);
}
