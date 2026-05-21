package app.sabios.core.entitlement.domain.model;

import java.util.Optional;

public interface EntitlementRepository {

    Entitlement save(Entitlement entitlement);

    Entitlement find(String id);

    Optional<Entitlement> findBy(String id);

    Optional<Entitlement> findByLeagueId(String leagueId);
}
