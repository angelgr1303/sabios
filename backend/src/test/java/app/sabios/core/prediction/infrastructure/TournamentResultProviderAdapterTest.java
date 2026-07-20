package app.sabios.core.prediction.infrastructure;

import app.sabios.core.prediction.application.scoring.ResolvedTournamentResult;
import app.sabios.core.tournament.domain.model.award.TournamentAward;
import app.sabios.core.tournament.domain.model.award.TournamentAwardRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.match.MatchStage;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import app.sabios.core.tournament.domain.model.player.Player;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Unit tests for {@link TournamentResultProviderAdapter}: derivation of
 * objective outcomes from matches/players, and the manual-override precedence
 * for top scorer / assister / top-scorer team.
 */
class TournamentResultProviderAdapterTest {

    private MatchRepository matches;
    private PlayerRepository players;
    private TournamentAwardRepository awards;
    private TournamentRepository tournaments;
    private TournamentResultProviderAdapter adapter;

    @BeforeEach
    void setUp() {
        matches = mock(MatchRepository.class);
        players = mock(PlayerRepository.class);
        awards = mock(TournamentAwardRepository.class);
        tournaments = mock(TournamentRepository.class);
        adapter = new TournamentResultProviderAdapter(matches, players, awards, tournaments);

        when(matches.all()).thenReturn(List.of());
        when(players.topScorers(anyInt())).thenReturn(List.of());
        when(players.topAssisters(anyInt())).thenReturn(List.of());
        when(tournaments.findCurrent()).thenReturn(Optional.empty());
        when(awards.findBy(anyString())).thenReturn(Optional.empty());
    }

    @Test
    void finalists_resolve_after_semis_even_if_final_not_played() {
        Match theFinal = match(MatchStage.finalStage(), MatchStatus.scheduled(), "arg", "fra", null, null, null);
        when(matches.all()).thenReturn(List.of(theFinal));

        ResolvedTournamentResult r = adapter.resolve();

        assertThat(r.finalists()).containsExactlyInAnyOrder("arg", "fra");
        assertThat(r.winnerTeamId()).isNull();
        assertThat(r.finalHomeGoals()).isNull();
        assertThat(r.finalAwayGoals()).isNull();
    }

    @Test
    void winner_and_score_only_once_final_is_finished() {
        Match theFinal = match(MatchStage.finalStage(), MatchStatus.finished(), "arg", "fra", 2, 1, "arg");
        when(matches.all()).thenReturn(List.of(theFinal));

        ResolvedTournamentResult r = adapter.resolve();

        assertThat(r.winnerTeamId()).isEqualTo("arg");
        assertThat(r.finalHomeGoals()).isEqualTo(2);
        assertThat(r.finalAwayGoals()).isEqualTo(1);
        assertThat(r.finalists()).containsExactlyInAnyOrder("arg", "fra");
    }

    @Test
    void semifinalists_collected_from_both_semi_fixtures() {
        Match sf1 = match(MatchStage.semi(), MatchStatus.scheduled(), "arg", "cro", null, null, null);
        Match sf2 = match(MatchStage.semi(), MatchStatus.scheduled(), "fra", "mar", null, null, null);
        when(matches.all()).thenReturn(List.of(sf1, sf2));

        ResolvedTournamentResult r = adapter.resolve();

        assertThat(r.semifinalists()).containsExactlyInAnyOrder("arg", "cro", "fra", "mar");
    }

    @Test
    void top_scorer_derived_from_stats_with_team_once_final_is_finished() {
        Match theFinal = match(MatchStage.finalStage(), MatchStatus.finished(), "arg", "fra", 2, 1, "arg");
        when(matches.all()).thenReturn(List.of(theFinal));
        when(players.topScorers(1)).thenReturn(List.of(player("messi", "arg", 8, 0)));

        ResolvedTournamentResult r = adapter.resolve();

        assertThat(r.topScorerPlayerId()).isEqualTo("messi");
        assertThat(r.topScorerTeamId()).isEqualTo("arg");
    }

    @Test
    void top_scorer_and_assister_not_resolved_until_final_is_finished() {
        // Mid-tournament: the final exists but is still to be played. The
        // provisional pichichi/assister must NOT become the scoring truth.
        Match theFinal = match(MatchStage.finalStage(), MatchStatus.scheduled(), "arg", "fra", null, null, null);
        when(matches.all()).thenReturn(List.of(theFinal));
        when(players.topScorers(1)).thenReturn(List.of(player("messi", "arg", 8, 0)));
        when(players.topAssisters(1)).thenReturn(List.of(player("debruyne", "bel", 0, 5)));

        ResolvedTournamentResult r = adapter.resolve();

        assertThat(r.topScorerPlayerId()).isNull();
        assertThat(r.topScorerTeamId()).isNull();
        assertThat(r.topAssisterPlayerId()).isNull();
    }

    @Test
    void top_scorer_not_resolved_when_no_goals_tracked() {
        Match theFinal = match(MatchStage.finalStage(), MatchStatus.finished(), "arg", "fra", 2, 1, "arg");
        when(matches.all()).thenReturn(List.of(theFinal));
        when(players.topScorers(1)).thenReturn(List.of(player("messi", "arg", 0, 0)));

        ResolvedTournamentResult r = adapter.resolve();

        assertThat(r.topScorerPlayerId()).isNull();
        assertThat(r.topScorerTeamId()).isNull();
    }

    @Test
    void manual_override_beats_derived_and_fills_missing_assister() {
        // Feed knows the scorer but not assists (assists come back 0).
        when(players.topScorers(1)).thenReturn(List.of(player("messi", "arg", 8, 0)));
        when(players.topAssisters(1)).thenReturn(List.of());

        Tournament t = mock(Tournament.class);
        when(t.id()).thenReturn("t1");
        when(tournaments.findCurrent()).thenReturn(Optional.of(t));
        TournamentAward award = new TournamentAward("t1");
        award.update(null, null, null, null, null, "ronaldo", "debruyne", "por");
        when(awards.findBy("t1")).thenReturn(Optional.of(award));

        ResolvedTournamentResult r = adapter.resolve();

        assertThat(r.topScorerPlayerId()).isEqualTo("ronaldo");   // override wins over derived "messi"
        assertThat(r.topScorerTeamId()).isEqualTo("por");         // override wins over derived "arg"
        assertThat(r.topAssisterPlayerId()).isEqualTo("debruyne"); // override fills the feed gap
    }

    // --- helpers --------------------------------------------------------------

    private static Match match(MatchStage stage, MatchStatus status,
                               String home, String away,
                               Integer hg, Integer ag, String winner) {
        Match m = mock(Match.class);
        when(m.stage()).thenReturn(stage);
        when(m.status()).thenReturn(status);
        when(m.homeTeamId()).thenReturn(home);
        when(m.awayTeamId()).thenReturn(away);
        when(m.homeGoals()).thenReturn(hg);
        when(m.awayGoals()).thenReturn(ag);
        when(m.winnerTeamId()).thenReturn(winner);
        return m;
    }

    private static Player player(String id, String teamId, int goals, int assists) {
        Player p = new Player(id, 1, id, "Attacker", teamId);
        p.updateStats(goals, assists);
        return p;
    }
}
