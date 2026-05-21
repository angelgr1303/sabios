package app.sabios.core.tournament.domain.model.tournament;

import java.util.List;
import java.util.Optional;

public interface TournamentRepository {

    Tournament save(Tournament tournament);

    Tournament find(String id);

    Optional<Tournament> findBy(String id);

    Optional<Tournament> findByExternalId(Integer externalId);

    Optional<Tournament> findByCode(String competitionCode);

    /**
     * Default lookup for the headline tournament (WC by convention).
     * Equivalent to {@code findByCode("WC")} for back-compat with older
     * callers that don't yet care about multi-competition.
     */
    Optional<Tournament> findCurrent();

    List<Tournament> all();
}
