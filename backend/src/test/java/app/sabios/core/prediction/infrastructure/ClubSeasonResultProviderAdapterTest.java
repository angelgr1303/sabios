package app.sabios.core.prediction.infrastructure;

import app.sabios.core.prediction.application.scoring.ClubSeasonResult;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.match.MatchStage;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStat;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStatRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Unit tests for {@link ClubSeasonResultProviderAdapter}: the season-finished
 * guard, the standings-derived positions for a round-robin league (PD), the
 * (competition, season) scoping, and the cup-shaped outcomes for a league_ko
 * competition (CL).
 */
class ClubSeasonResultProviderAdapterTest {

    private static final Integer SEASON = 2381;

    private MatchRepository matches;
    private PlayerCompetitionStatRepository playerStats;
    private ClubSeasonResultProviderAdapter adapter;

    @BeforeEach
    void setUp() {
        matches = mock(MatchRepository.class);
        playerStats = mock(PlayerCompetitionStatRepository.class);
        adapter = new ClubSeasonResultProviderAdapter(matches, playerStats);

        when(matches.all()).thenReturn(List.of());
        when(playerStats.topScorers(anyString(), any(), anyInt())).thenReturn(List.of());
        when(playerStats.topAssisters(anyString(), any(), anyInt())).thenReturn(List.of());
    }

    // --- PD (round-robin league) ----------------------------------------------

    @Test
    void nothing_resolves_while_the_season_still_has_playable_fixtures() {
        List<Match> fixtures = new ArrayList<>(finishedMiniSeason());
        fixtures.add(match("PD", SEASON, MatchStage.group(), MatchStatus.scheduled(), "t1", "t2", null, null, null));
        when(matches.all()).thenReturn(fixtures);
        when(playerStats.topScorers("PD", SEASON, 1)).thenReturn(List.of(stat("lewa", "PD", SEASON, 25, 3)));

        ClubSeasonResult r = adapter.resolve("PD", SEASON);

        assertThat(r.winnerTeamId()).isNull();
        assertThat(r.table()).isNull();
        assertThat(r.relegationTeamIds()).isNull();
        // The provisional pichichi must not leak out before the season ends.
        assertThat(r.topScorerPlayerId()).isNull();
    }

    @Test
    void finished_league_season_resolves_table_positions_and_scoped_player_props() {
        // Build the fixture mocks BEFORE stubbing matches.all() — creating them
        // inside thenReturn() would nest stubbings (UnfinishedStubbingException).
        List<Match> fixtures = finishedMiniSeason();
        when(matches.all()).thenReturn(fixtures);
        when(playerStats.topScorers("PD", SEASON, 1)).thenReturn(List.of(stat("lewa", "PD", SEASON, 25, 3)));
        when(playerStats.topAssisters("PD", SEASON, 1)).thenReturn(List.of(stat("pedri", "PD", SEASON, 4, 12)));

        ClubSeasonResult r = adapter.resolve("PD", SEASON);

        // Mini-season truth (see finishedMiniSeason): t1 > t2 > ... > t8.
        assertThat(r.table()).containsExactly("t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8");
        assertThat(r.winnerTeamId()).isEqualTo("t1");
        assertThat(r.runnerUpTeamId()).isEqualTo("t2");
        assertThat(r.thirdTeamId()).isEqualTo("t3");
        assertThat(r.europaTeamIds()).containsExactlyInAnyOrder("t5", "t6");     // 5º-6º
        assertThat(r.conferenceTeamIds()).containsExactly("t7");                 // 7º
        assertThat(r.relegationTeamIds()).containsExactlyInAnyOrder("t6", "t7", "t8"); // last 3
        assertThat(r.topScorerPlayerId()).isEqualTo("lewa");
        assertThat(r.topAssisterPlayerId()).isEqualTo("pedri");
        // A round-robin league has no cup outcomes.
        assertThat(r.semifinalists()).isNull();
        assertThat(r.finalHomeGoals()).isNull();
    }

    @Test
    void other_seasons_and_competitions_fixtures_are_ignored() {
        List<Match> fixtures = new ArrayList<>(finishedMiniSeason());
        // Next season's opener (scheduled) and a CL fixture must not keep this
        // season "unfinished" nor enter its table.
        fixtures.add(match("PD", 2500, MatchStage.group(), MatchStatus.scheduled(), "t1", "t2", null, null, null));
        fixtures.add(match("CL", SEASON, MatchStage.group(), MatchStatus.scheduled(), "rma", "psg", null, null, null));
        when(matches.all()).thenReturn(fixtures);

        ClubSeasonResult r = adapter.resolve("PD", SEASON);

        assertThat(r.winnerTeamId()).isEqualTo("t1");
        assertThat(r.table()).doesNotContain("rma", "psg");
    }

    @Test
    void competition_without_fixtures_resolves_nothing() {
        ClubSeasonResult r = adapter.resolve("PD", SEASON);

        assertThat(r).isEqualTo(ClubSeasonResult.empty());
    }

    // --- CL (league phase + knockout) -------------------------------------------

    @Test
    void cl_winner_runner_up_and_final_score_come_from_the_final_fixture() {
        Match theFinal = match("CL", SEASON, MatchStage.finalStage(), MatchStatus.finished(), "rma", "mci", 2, 1, "rma");
        Match sf1 = match("CL", SEASON, MatchStage.semi(), MatchStatus.finished(), "rma", "psg", 1, 0, "rma");
        Match sf2 = match("CL", SEASON, MatchStage.semi(), MatchStatus.finished(), "mci", "int", 3, 1, "mci");
        when(matches.all()).thenReturn(List.of(theFinal, sf1, sf2));
        when(playerStats.topScorers("CL", SEASON, 1)).thenReturn(List.of(stat("haaland", "CL", SEASON, 11, 1)));

        ClubSeasonResult r = adapter.resolve("CL", SEASON);

        assertThat(r.winnerTeamId()).isEqualTo("rma");
        assertThat(r.runnerUpTeamId()).isEqualTo("mci");   // the finalist that lost
        assertThat(r.finalHomeGoals()).isEqualTo(2);
        assertThat(r.finalAwayGoals()).isEqualTo(1);
        assertThat(r.semifinalists()).containsExactlyInAnyOrder("rma", "psg", "mci", "int");
        assertThat(r.topScorerPlayerId()).isEqualTo("haaland");
        // A cup has no third / Europa / Conference / relegation.
        assertThat(r.thirdTeamId()).isNull();
        assertThat(r.relegationTeamIds()).isNull();
    }

    @Test
    void cl_scorer_props_wait_for_the_final_but_semifinalists_do_not() {
        Match theFinal = match("CL", SEASON, MatchStage.finalStage(), MatchStatus.scheduled(), "rma", "mci", null, null, null);
        Match sf1 = match("CL", SEASON, MatchStage.semi(), MatchStatus.finished(), "rma", "psg", 1, 0, "rma");
        when(matches.all()).thenReturn(List.of(theFinal, sf1));
        when(playerStats.topScorers("CL", SEASON, 1)).thenReturn(List.of(stat("haaland", "CL", SEASON, 11, 1)));

        ClubSeasonResult r = adapter.resolve("CL", SEASON);

        assertThat(r.winnerTeamId()).isNull();
        assertThat(r.topScorerPlayerId()).isNull();
        assertThat(r.semifinalists()).containsExactlyInAnyOrder("rma", "psg");
    }

    @Test
    void cl_league_phase_table_resolves_once_the_league_phase_is_complete() {
        // League phase done (rma beat psg twice), knockout still to be played:
        // the league-phase table is final even though the season is not.
        Match md1 = match("CL", SEASON, MatchStage.group(), MatchStatus.finished(), "rma", "psg", 2, 0, "rma");
        Match md2 = match("CL", SEASON, MatchStage.group(), MatchStatus.finished(), "psg", "rma", 0, 1, "rma");
        Match semi = match("CL", SEASON, MatchStage.semi(), MatchStatus.scheduled(), "rma", "psg", null, null, null);
        when(matches.all()).thenReturn(List.of(md1, md2, semi));

        ClubSeasonResult r = adapter.resolve("CL", SEASON);

        assertThat(r.table()).containsExactly("rma", "psg");
        assertThat(r.winnerTeamId()).isNull();   // the cup is not decided by the table
    }

    // --- helpers ---------------------------------------------------------------

    /**
     * A complete finished PD mini-season with a strict pecking order: t1..t8,
     * where every team beats all lower-ranked teams 1-0 (single round-robin).
     * Final table is exactly t1 > t2 > ... > t8.
     */
    private static List<Match> finishedMiniSeason() {
        List<Match> fixtures = new ArrayList<>();
        for (int i = 1; i <= 8; i++) {
            for (int j = i + 1; j <= 8; j++) {
                fixtures.add(match("PD", SEASON, MatchStage.group(), MatchStatus.finished(),
                    "t" + i, "t" + j, 1, 0, "t" + i));
            }
        }
        return fixtures;
    }

    private static Match match(String competitionCode, Integer seasonId, MatchStage stage,
                               MatchStatus status, String home, String away,
                               Integer hg, Integer ag, String winner) {
        Match m = mock(Match.class);
        when(m.competitionCode()).thenReturn(competitionCode);
        when(m.seasonId()).thenReturn(seasonId);
        when(m.stage()).thenReturn(stage);
        when(m.status()).thenReturn(status);
        when(m.homeTeamId()).thenReturn(home);
        when(m.awayTeamId()).thenReturn(away);
        when(m.homeGoals()).thenReturn(hg);
        when(m.awayGoals()).thenReturn(ag);
        when(m.winnerTeamId()).thenReturn(winner);
        return m;
    }

    private static PlayerCompetitionStat stat(String playerId, String competitionCode,
                                              Integer seasonId, int goals, int assists) {
        PlayerCompetitionStat s = new PlayerCompetitionStat("s-" + playerId, playerId, competitionCode, seasonId, "team");
        s.updateStats(goals, assists, "team");
        return s;
    }
}
