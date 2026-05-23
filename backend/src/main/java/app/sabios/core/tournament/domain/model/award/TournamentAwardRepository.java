package app.sabios.core.tournament.domain.model.award;

import java.util.Optional;

/**
 * Domain repository for {@link TournamentAward}.
 */
public interface TournamentAwardRepository {

    TournamentAward save(TournamentAward award);

    Optional<TournamentAward> findBy(String tournamentId);
}
