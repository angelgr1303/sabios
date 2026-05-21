package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncScorers;
import app.sabios.core.ingestion.domain.dto.FootballDataScorer;
import app.sabios.core.tournament.domain.model.player.Player;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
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
    private final String competitionCode;

    public SyncScorersHandler(FootballDataProvider provider,
                              PlayerRepository players,
                              TeamRepository teams,
                              @Value("${app.football.competition-code:WC}") String competitionCode) {
        this.provider = provider;
        this.players = players;
        this.teams = teams;
        this.competitionCode = competitionCode;
    }

    @Override
    public Object handle(SyncScorers command) {
        List<FootballDataScorer> upstream = provider.fetchScorers(competitionCode);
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
