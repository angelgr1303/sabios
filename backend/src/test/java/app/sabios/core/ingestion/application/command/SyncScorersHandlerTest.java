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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Covers the competition scoping of the scorers sync: a player fed by two
 * competitions keeps a separate {@link PlayerCompetitionStat} tally per
 * competition (and season), while the legacy global {@link Player} counters
 * keep last-sync-wins behaviour for the public views.
 */
class SyncScorersHandlerTest {

    private FootballDataProvider provider;
    private PlayerRepository players;
    private TeamRepository teams;
    private InMemoryStatRepository stats;
    private MatchRepository matches;
    private SyncScorersHandler handler;

    private Player mbappe;
    private Team france;
    private Team realMadrid;

    @BeforeEach
    void setUp() {
        provider = mock(FootballDataProvider.class);
        players = mock(PlayerRepository.class);
        teams = mock(TeamRepository.class);
        stats = new InMemoryStatRepository();
        matches = mock(MatchRepository.class);
        handler = new SyncScorersHandler(provider, players, teams, stats, matches);

        france = new Team(UUID.randomUUID().toString(), 101, "FRA", "France", null, "A", "t-wc");
        realMadrid = new Team(UUID.randomUUID().toString(), 201, "RMA", "Real Madrid", null, null, "t-pd");
        when(teams.findByExternalId(101)).thenReturn(Optional.of(france));
        when(teams.findByExternalId(201)).thenReturn(Optional.of(realMadrid));

        mbappe = new Player("p-mbappe", 7, "Mbappé", "Attacker", france.id());
        when(players.findByExternalId(7)).thenReturn(Optional.of(mbappe));
        when(players.save(any(Player.class))).thenAnswer(inv -> inv.getArgument(0));

        when(matches.all()).thenReturn(List.of());
        when(provider.fetchScorers(anyString())).thenReturn(List.of());
    }

    @Test
    void same_player_keeps_a_separate_tally_per_competition() {
        // WC feed: 8 goals with France. PD feed: 31 goals with Real Madrid.
        when(provider.fetchScorers("WC")).thenReturn(List.of(scorer(7, "Mbappé", 101, 8, 2)));
        when(provider.fetchScorers("PD")).thenReturn(List.of(scorer(7, "Mbappé", 201, 31, 5)));

        handler.handle(new SyncScorers("WC"));
        handler.handle(new SyncScorers("PD"));

        List<PlayerCompetitionStat> wcTop = stats.topScorers("WC", null, 1);
        List<PlayerCompetitionStat> pdTop = stats.topScorers("PD", null, 1);
        assertThat(wcTop).hasSize(1);
        assertThat(wcTop.get(0).goals()).isEqualTo(8);
        assertThat(wcTop.get(0).teamId()).isEqualTo(france.id());     // WC squad, not the club
        assertThat(pdTop).hasSize(1);
        assertThat(pdTop.get(0).goals()).isEqualTo(31);
        assertThat(pdTop.get(0).teamId()).isEqualTo(realMadrid.id());
        // The legacy global tally stays last-sync-wins (display only).
        assertThat(mbappe.tournamentGoals()).isEqualTo(31);
    }

    @Test
    void resync_updates_the_existing_scoped_row_instead_of_duplicating() {
        when(provider.fetchScorers("PD")).thenReturn(List.of(scorer(7, "Mbappé", 201, 30, 5)));
        handler.handle(new SyncScorers("PD"));
        when(provider.fetchScorers("PD")).thenReturn(List.of(scorer(7, "Mbappé", 201, 31, 5)));
        handler.handle(new SyncScorers("PD"));

        assertThat(stats.rows).hasSize(1);
        assertThat(stats.rows.get(0).goals()).isEqualTo(31);
    }

    @Test
    void scoped_rows_are_stamped_with_the_competitions_current_season() {
        Match finished = mock(Match.class);
        when(finished.competitionCode()).thenReturn("PD");
        when(finished.seasonId()).thenReturn(2381);
        when(matches.all()).thenReturn(List.of(finished));
        when(provider.fetchScorers("PD")).thenReturn(List.of(scorer(7, "Mbappé", 201, 31, 5)));

        handler.handle(new SyncScorers("PD"));

        assertThat(stats.rows).hasSize(1);
        assertThat(stats.rows.get(0).seasonId()).isEqualTo(2381);
        assertThat(stats.topScorers("PD", 2381, 1)).hasSize(1);
    }

    @Test
    void scorer_of_an_unsynced_team_is_skipped() {
        when(provider.fetchScorers("PD")).thenReturn(List.of(scorer(9, "Unknown", 999, 4, 0)));
        when(teams.findByExternalId(999)).thenReturn(Optional.empty());

        handler.handle(new SyncScorers("PD"));

        assertThat(stats.rows).isEmpty();
    }

    // --- helpers --------------------------------------------------------------

    private static FootballDataScorer scorer(int playerExternalId, String name,
                                             int teamExternalId, int goals, int assists) {
        return new FootballDataScorer(playerExternalId, name, teamExternalId, goals, assists, 0);
    }

    /** Minimal in-memory fake mirroring the Hibernate repository's semantics. */
    private static final class InMemoryStatRepository implements PlayerCompetitionStatRepository {
        private final List<PlayerCompetitionStat> rows = new ArrayList<>();

        @Override
        public PlayerCompetitionStat save(PlayerCompetitionStat stat) {
            rows.add(stat);
            return stat;
        }

        @Override
        public Optional<PlayerCompetitionStat> findByPlayerAndCompetitionAndSeason(
                String playerId, String competitionCode, Integer seasonId) {
            return rows.stream()
                .filter(s -> s.playerId().equals(playerId))
                .filter(s -> s.competitionCode().equals(competitionCode))
                .filter(s -> Objects.equals(s.seasonId(), seasonId))
                .findFirst();
        }

        @Override
        public List<PlayerCompetitionStat> topScorers(String competitionCode, Integer seasonId, int limit) {
            return ranked(competitionCode, seasonId, limit, true);
        }

        @Override
        public List<PlayerCompetitionStat> topAssisters(String competitionCode, Integer seasonId, int limit) {
            return ranked(competitionCode, seasonId, limit, false);
        }

        private List<PlayerCompetitionStat> ranked(String competitionCode, Integer seasonId,
                                                   int limit, boolean byGoals) {
            return rows.stream()
                .filter(s -> s.competitionCode().equals(competitionCode))
                .filter(s -> seasonId == null || s.seasonId() == null || s.seasonId().equals(seasonId))
                .sorted((a, b) -> byGoals
                    ? Integer.compare(b.goals(), a.goals())
                    : Integer.compare(b.assists(), a.assists()))
                .limit(limit)
                .toList();
        }

        @Override
        public List<PlayerCompetitionStat> all() {
            return List.copyOf(rows);
        }
    }
}
