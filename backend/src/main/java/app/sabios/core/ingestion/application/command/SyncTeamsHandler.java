package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncTeams;
import app.sabios.core.ingestion.domain.dto.FootballDataPlayer;
import app.sabios.core.ingestion.domain.dto.FootballDataTeam;
import app.sabios.core.tournament.domain.model.player.Player;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Caching;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Synchronizes teams for a given competition code. For each upstream team we
 * look up by external id, creating it when absent and updating mutable
 * fields when present.
 */
@Component
public class SyncTeamsHandler implements CommandHandler<SyncTeams> {

    private static final Logger log = LoggerFactory.getLogger(SyncTeamsHandler.class);

    private final FootballDataProvider provider;
    private final TeamRepository teams;
    private final PlayerRepository players;
    private final TournamentRepository tournaments;

    public SyncTeamsHandler(FootballDataProvider provider,
                            TeamRepository teams,
                            PlayerRepository players,
                            TournamentRepository tournaments) {
        this.provider = provider;
        this.teams = teams;
        this.players = players;
        this.tournaments = tournaments;
    }

    // Sync wipes both team and player caches: a fresh team list can renumber
    // group_key, swap crests, etc. Players belong to teams so their cache is
    // tied to the upstream refresh too.
    @Override
    @Caching(evict = {
        @CacheEvict(cacheNames = CacheConfig.PUBLIC_TEAMS, allEntries = true),
        @CacheEvict(cacheNames = CacheConfig.PUBLIC_PLAYERS, allEntries = true)
    })
    public Object handle(SyncTeams command) {
        String code = command.competitionCode();
        Tournament tournament = tournaments.findByCode(code).orElse(null);
        if (tournament == null) {
            log.warn("Skipping team sync for '{}': tournament has not been initialized yet.", code);
            return null;
        }

        List<FootballDataTeam> upstream = provider.fetchTeams(code);
        int playersSynced = 0;
        int pruned = 0;

        for (FootballDataTeam t : upstream) {
            Team team = teams.findByExternalId(t.externalId()).orElse(null);
            if (team != null) {
                team.updateProfile(t.code(), t.name(), t.crestUrl(), t.groupKey());
            } else {
                team = new Team(
                    UUID.randomUUID().toString(),
                    t.externalId(),
                    t.code(),
                    t.name(),
                    t.crestUrl(),
                    t.groupKey(),
                    tournament.id()
                );
                teams.save(team);
            }

            // Sync squad members for this team. Snapshot the currently-active
            // roster BEFORE upserting so we can prune anyone who dropped out.
            final String teamId = team.id();
            List<Player> activeBefore = players.findByTeam(teamId);
            Set<Integer> squadIds = new HashSet<>();

            if (t.squad() != null) {
                for (FootballDataPlayer p : t.squad()) {
                    if (p.externalId() == null) continue;
                    squadIds.add(p.externalId());

                    players.findByExternalId(p.externalId()).ifPresentOrElse(
                        existing -> {
                            existing.updateProfile(p.name(), p.position(), teamId);
                            existing.activate(); // re-include if it had been pruned
                        },
                        () -> {
                            Player created = new Player(
                                UUID.randomUUID().toString(),
                                p.externalId(),
                                p.name(),
                                p.position(),
                                teamId
                            );
                            players.save(created);
                        }
                    );
                    playersSynced++;
                }
            }

            // Prune: deactivate active players no longer in the squad so the
            // public roster mirrors the provider exactly. Guarded by a non-empty
            // squad so a transient empty/partial API response (e.g. rate-limited)
            // can never wipe a team's roster. Soft-delete keeps predictions that
            // reference these players resolvable.
            if (!squadIds.isEmpty()) {
                for (Player existing : activeBefore) {
                    if (!squadIds.contains(existing.externalId())) {
                        existing.deactivate();
                        pruned++;
                    }
                }
            }
        }

        log.info("Team sync for '{}': {} teams, {} squad members processed, {} pruned.",
            code, upstream.size(), playersSynced, pruned);
        return null;
    }
}
