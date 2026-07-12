package app.sabios.core.league.application;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
// Los helpers match()/league() stubean todos los accessors aunque cada caso
// use un subconjunto — lenient para no pelear con strict-stubs.
@MockitoSettings(strictness = Strictness.LENIENT)
class LeagueSeasonStateTest {

    @Mock
    private LeagueRepository leagues;

    @Mock
    private MatchRepository matches;

    private LeagueSeasonState state() {
        return new LeagueSeasonState(leagues, matches);
    }

    private static Match match(String competition, Integer seasonId, String status) {
        Match m = mock(Match.class);
        when(m.competitionCode()).thenReturn(competition);
        when(m.seasonId()).thenReturn(seasonId);
        when(m.status()).thenReturn(MatchStatus.of(status));
        return m;
    }

    private static League league(String competition, Integer seasonId) {
        League l = mock(League.class);
        when(l.competitionCode()).thenReturn(competition);
        when(l.seasonId()).thenReturn(seasonId);
        return l;
    }

    @Test
    void season_with_pending_fixtures_is_not_finished() {
        List<Match> fixtures = List.of(
            match("PD", 2381, "finished"),
            match("PD", 2381, "scheduled")
        );
        when(matches.all()).thenReturn(fixtures);
        assertThat(state().seasonFinished(league("PD", 2381))).isFalse();
    }

    @Test
    void season_is_finished_once_every_fixture_is_done() {
        List<Match> fixtures = List.of(
            match("PD", 2381, "finished"),
            match("PD", 2381, "cancelled")
        );
        when(matches.all()).thenReturn(fixtures);
        assertThat(state().seasonFinished(league("PD", 2381))).isTrue();
    }

    @Test
    void next_seasons_fixtures_do_not_revive_an_archived_league() {
        // La MD1 del 27/28 (scheduled) no debe "revivir" una liga del 26/27.
        List<Match> fixtures = List.of(
            match("PD", 2381, "finished"),
            match("PD", 2500, "scheduled")
        );
        when(matches.all()).thenReturn(fixtures);
        assertThat(state().seasonFinished(league("PD", 2381))).isTrue();
    }

    @Test
    void postponed_fixture_keeps_the_season_alive() {
        List<Match> fixtures = List.of(
            match("PD", 2381, "finished"),
            match("PD", 2381, "postponed")
        );
        when(matches.all()).thenReturn(fixtures);
        assertThat(state().seasonFinished(league("PD", 2381))).isFalse();
    }

    @Test
    void league_without_fixtures_yet_is_not_archived() {
        // Liga creada antes de que football-data publique el calendario.
        List<Match> fixtures = List.of(match("CL", 2400, "scheduled"));
        when(matches.all()).thenReturn(fixtures);
        assertThat(state().seasonFinished(league("PD", 2381))).isFalse();
    }

    @Test
    void legacy_league_without_bound_season_uses_whole_competition() {
        List<Match> fixtures = List.of(
            match("WC", null, "finished"),
            match("PD", 2381, "scheduled")
        );
        when(matches.all()).thenReturn(fixtures);
        assertThat(state().seasonFinished(league("WC", null))).isTrue();
    }

    @Test
    void current_season_is_the_max_season_id_of_the_competition() {
        List<Match> fixtures = List.of(
            match("PD", 2311, "finished"),
            match("PD", 2381, "scheduled"),
            match("CL", 2400, "scheduled")
        );
        when(matches.all()).thenReturn(fixtures);
        assertThat(state().currentSeason("PD")).isEqualTo(2381);
        assertThat(state().currentSeason("WC")).isNull();
    }
}
