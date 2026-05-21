package app.sabios.core.tournament.infrastructure.domain.model.tournament;

import app.sabios.core.tournament.application.query.TournamentView;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.HibernateRepository;
import jakarta.persistence.NoResultException;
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
    public Optional<Tournament> findCurrent() {
        // Singleton: pick the earliest created tournament.
        return em.createQuery(
                "SELECT t FROM Tournament t ORDER BY t.createdAt ASC",
                Tournament.class)
            .setMaxResults(1)
            .getResultList()
            .stream()
            .findFirst();
    }

    public Optional<TournamentView> currentAsView() {
        return findCurrent().map(TournamentView::new);
    }
}
