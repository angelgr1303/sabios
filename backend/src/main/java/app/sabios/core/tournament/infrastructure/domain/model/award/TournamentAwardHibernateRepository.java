package app.sabios.core.tournament.infrastructure.domain.model.award;

import app.sabios.core.tournament.domain.model.award.TournamentAward;
import app.sabios.core.tournament.domain.model.award.TournamentAwardRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class TournamentAwardHibernateRepository
        extends HibernateRepository<TournamentAward>
        implements TournamentAwardRepository {

    public TournamentAwardHibernateRepository() {
        super(TournamentAward.class);
    }

    @Override
    public Optional<TournamentAward> findBy(String tournamentId) {
        return Optional.ofNullable(em.find(TournamentAward.class, tournamentId));
    }
}
