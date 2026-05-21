package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncScorers;
import app.sabios.core.ingestion.domain.dto.FootballDataScorer;
import app.sabios.core.tournament.domain.model.player.Player;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Updates {@link Player} aggregates with the running goal/assist counts from
 * the upstream {@code /scorers} endpoint. New players (those not yet seen by
 * team sync) are created on the fly so the predictions context can lock onto
 * a stable id immediately.
 */
@Component
public class SyncScorersHandler implements CommandHandler<SyncScorers> {

    private static final Logger log = LoggerFactory.getLogger(SyncScorersHandler.class);

    private final FootballDataProvider provider;
    private final PlayerRepository players;
    private final TeamRepository teams;

    public SyncScorersHandler(FootballDataProvider provider,
                              PlayerRepository players,
                              TeamRepository teams) {
        this.provider = provider;
        this.players = players;
        this.teams = teams;
    }

    // Scorer goal/assist tallies feed the public players view; evict so the
    // pichichi/top-assister tab reflects the most recent sync within seconds
    // rather than waiting for the 5-minute TTL to lapse.
    @Override
    @CacheEvict(cacheNames = CacheConfig.PUBLIC_PLAYERS, allEntries = true)
    public Object handle(SyncScorers command) {
        List<FootballDataScorer> upstream = provider.fetchScorers(command.competitionCode());
        for (FootballDataScorer s : upstream) {
            Optional<Team> team = teams.findByExternalId(s.teamExternalId());
            if (team.isEmpty()) {
                log.warn("Skipping scorer {}: team {} not synced yet.",
                    s.playerName(), s.teamExternalId());
                continue;
            }

            Optional<Player> existing = players.findByExternalId(s.playerExternalId());
            if (existing.isPresent()) {
                Player p = existing.get();
                p.updateProfile(s.playerName(), p.position(), team.get().id());
                p.updateStats(s.goals(), s.assists());
            } else {
                Player created = new Player(
                    UUID.randomUUID().toString(),
                    s.playerExternalId(),
                    s.playerName(),
                    null,
                    team.get().id()
                );
                created.updateStats(s.goals(), s.assists());
                players.save(created);
            }
        }
        return null;
    }
}
