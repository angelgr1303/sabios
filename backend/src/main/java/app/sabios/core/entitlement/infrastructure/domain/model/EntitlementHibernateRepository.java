package app.sabios.core.entitlement.infrastructure.domain.model;

import app.sabios.core.entitlement.domain.model.Entitlement;
import app.sabios.core.entitlement.domain.model.EntitlementRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class EntitlementHibernateRepository
        extends HibernateRepository<Entitlement>
        implements EntitlementRepository {

    public EntitlementHibernateRepository() {
        super(Entitlement.class);
    }

    @Override
    public Optional<Entitlement> findByLeagueId(String leagueId) {
        return em.createQuery(
                "SELECT e FROM Entitlement e WHERE e.leagueId = :leagueId",
                Entitlement.class)
            .setParameter("leagueId", leagueId)
            .getResultList()
            .stream()
            .findFirst();
    }
}
