package app.sabios.core.prediction.infrastructure;

import app.sabios.core.prediction.application.scoring.PlayerPositionPort;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import org.springframework.stereotype.Component;

/**
 * Adapter that backs the prediction-owned {@link PlayerPositionPort} with the
 * tournament {@code Player} aggregate.
 *
 * <p>Lives in the prediction context (not tournament) to keep the dependency
 * direction strict — tournament never imports prediction, but prediction may
 * read tournament read-models. Mirrors {@code MatchSnapshotProviderAdapter} /
 * {@code MatchdayCompletionAdapter}.
 */
@Component
public class PlayerPositionAdapter implements PlayerPositionPort {

    private final PlayerRepository players;

    public PlayerPositionAdapter(PlayerRepository players) {
        this.players = players;
    }

    @Override
    public String positionOf(String playerId) {
        if (playerId == null) {
            return null;
        }
        return players.findBy(playerId)
            .map(p -> p.position())
            .orElse(null);
    }
}
