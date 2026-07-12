package app.sabios.core.tournament.domain.model.player;

import java.util.List;
import java.util.Optional;

/**
 * Domain repository for {@link Player}.
 */
public interface PlayerRepository {

    Player save(Player player);

    Player find(String id);

    Optional<Player> findBy(String id);

    Optional<Player> findByExternalId(Integer externalId);

    List<Player> findByTeam(String teamId);

    /**
     * Top scorers ordered by goals descending, then assists descending.
     */
    List<Player> topScorers(int limit);

    /**
     * Top assisters ordered by assists descending, then goals descending.
     */
    List<Player> topAssisters(int limit);

    List<Player> all();
}
