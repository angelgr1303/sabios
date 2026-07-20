package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncScorers;
import app.sabios.core.ingestion.domain.dto.FootballDataScorer;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.player.Player;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStat;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStatRepository;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * Updates {@link Player} aggregates with the running goal/assist counts from
 * the upstream {@code /scorers} endpoint. New players (those not yet seen by
 * team sync) are created on the fly so the predictions context can lock onto
 * a stable id immediately.
 *
 * <p>Besides the legacy global tally on {@link Player} (kept for the public
 * views), each sync also upserts the competition-scoped
 * {@link PlayerCompetitionStat} row for the competition being synced — the
 * scoped rows are the scoring truth, so a player fed by two competitions
 * (e.g. PD and CL) can never contaminate the other's Pichichi/top-assister
 * resolution by whichever feed synced last.
 */
@Component
public class SyncScorersHandler implements CommandHandler<SyncScorers> {

    private static final Logger log = LoggerFactory.getLogger(SyncScorersHandler.class);

    private final FootballDataProvider provider;
    private final PlayerRepository players;
    private final TeamRepository teams;
    private final PlayerCompetitionStatRepository competitionStats;
    private final MatchRepository matches;

    public SyncScorersHandler(FootballDataProvider provider,
                              PlayerRepository players,
                              TeamRepository teams,
                              PlayerCompetitionStatRepository competitionStats,
                              MatchRepository matches) {
        this.provider = provider;
        this.players = players;
        this.teams = teams;
        this.competitionStats = competitionStats;
        this.matches = matches;
    }

    // Scorer goal/assist tallies feed the public players view; evict so the
    // pichichi/top-assister tab reflects the most recent sync within seconds
    // rather than waiting for the 5-minute TTL to lapse.
    @Override
    @CacheEvict(cacheNames = CacheConfig.PUBLIC_PLAYERS, allEntries = true)
    public Object handle(SyncScorers command) {
        List<FootballDataScorer> upstream = provider.fetchScorers(command.competitionCode());
        // The free /scorers feed always reports the competition's CURRENT season,
        // so stamp the rows with it (max season id over the synced fixtures —
        // same derivation as LeagueSeasonState#currentSeason).
        Integer seasonId = currentSeason(command.competitionCode());
        for (FootballDataScorer s : upstream) {
            Optional<Team> team = teams.findByExternalId(s.teamExternalId());
            if (team.isEmpty()) {
                log.warn("Skipping scorer {}: team {} not synced yet.",
                    s.playerName(), s.teamExternalId());
                continue;
            }

            Optional<Player> existing = players.findByExternalId(s.playerExternalId());
            Player player;
            if (existing.isPresent()) {
                player = existing.get();
                player.updateProfile(s.playerName(), player.position(), team.get().id());
                player.updateStats(s.goals(), s.assists());
            } else {
                player = new Player(
                    UUID.randomUUID().toString(),
                    s.playerExternalId(),
                    s.playerName(),
                    null,
                    team.get().id()
                );
                player.updateStats(s.goals(), s.assists());
                players.save(player);
            }

            upsertCompetitionStat(player.id(), command.competitionCode(), seasonId,
                team.get().id(), s.goals(), s.assists());
        }
        return null;
    }

    /** Upsert the per-(player, competition, season) scoped tally. */
    private void upsertCompetitionStat(String playerId, String competitionCode, Integer seasonId,
                                       String teamId, int goals, int assists) {
        PlayerCompetitionStat stat = competitionStats
            .findByPlayerAndCompetitionAndSeason(playerId, competitionCode, seasonId)
            .orElseGet(() -> competitionStats.save(new PlayerCompetitionStat(
                UUID.randomUUID().toString(), playerId, competitionCode, seasonId, teamId
            )));
        stat.updateStats(goals, assists, teamId);
    }

    /** Latest season id known for the competition, or {@code null} when the feed has none yet. */
    private Integer currentSeason(String competitionCode) {
        return matches.all().stream()
            .filter(m -> Objects.equals(competitionCode, m.competitionCode()))
            .map(Match::seasonId)
            .filter(Objects::nonNull)
            .max(Comparator.naturalOrder())
            .orElse(null);
    }
}
