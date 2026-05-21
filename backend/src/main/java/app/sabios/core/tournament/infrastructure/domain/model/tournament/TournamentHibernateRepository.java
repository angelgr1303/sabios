package app.sabios.core.tournament.infrastructure.domain.model.tournament;

import app.sabios.core.tournament.application.query.TournamentView;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.HibernateRepository;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import jakarta.persistence.NoResultException;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class TournamentHibernateRepository extends HibernateRepository<Tournament> implements TournamentRepository {

    public TournamentHibernateRepository() {
        super(Tournament.class);
    }

    @Override
    public Optional<Tournament> findByExternalId(Integer externalId) {
        try {
            Tournament t = em.createQuery(
                    "SELECT t FROM Tournament t WHERE t.externalId = :externalId",
                    Tournament.class)
                .setParameter("externalId", externalId)
                .setMaxResults(1)
                .getSingleResult();
            return Optional.of(t);
        } catch (NoResultException e) {
            return Optional.empty();
        }
    }

    @Override
    public Optional<Tournament> findByCode(String competitionCode) {
        return em.createQuery(
                "SELECT t FROM Tournament t WHERE t.competitionCode = :code",
                Tournament.class)
            .setParameter("code", competitionCode)
            .setMaxResults(1)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Override
    public Optional<Tournament> findCurrent() {
        // Prefer the WC tournament when present; otherwise fall back to the
        // earliest-created tournament (keeps back-compat with single-tournament
        // setups while letting multi-competition deployments coexist).
        Optional<Tournament> wc = findByCode("WC");
        if (wc.isPresent()) return wc;
        return em.createQuery(
                "SELECT t FROM Tournament t ORDER BY t.createdAt ASC",
                Tournament.class)
            .setMaxResults(1)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Cacheable(cacheNames = CacheConfig.PUBLIC_TOURNAMENT, key = "'current'")
    public Optional<TournamentView> currentAsView() {
        return findCurrent().map(TournamentView::new);
    }
}
