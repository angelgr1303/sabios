package app.sabios.core.tournament.domain.model.tournament;

import java.util.List;
import java.util.Optional;

/**
 * Domain repository for the singleton {@link Tournament} aggregate.
 */
public interface TournamentRepository {

    Tournament save(Tournament tournament);

    Tournament find(String id);

    Optional<Tournament> findBy(String id);

    Optional<Tournament> findByExternalId(Integer externalId);

    /**
     * Returns the current tournament if one has been initialized.
     *
     * <p>The application only supports a single tournament at a time; this is
     * the canonical lookup used by the public read endpoints and the
     * ingestion bootstrap listener.
     */
    Optional<Tournament> findCurrent();

    List<Tournament> all();
}
