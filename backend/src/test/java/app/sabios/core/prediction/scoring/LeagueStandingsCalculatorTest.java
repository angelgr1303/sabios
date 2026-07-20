package app.sabios.core.prediction.scoring;

import app.sabios.core.prediction.application.scoring.LeagueStandingsCalculator;
import app.sabios.core.prediction.application.scoring.LeagueStandingsCalculator.TeamMatchResult;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for {@link LeagueStandingsCalculator}: 3/1/0 points, then goal
 * difference, then goals scored, then team id as the stable last resort.
 */
class LeagueStandingsCalculatorTest {

    @Test
    void orders_by_points_first() {
        // bar beats rma and cel; rma beats cel: bar 6, rma 3, cel 0.
        List<String> table = LeagueStandingsCalculator.table(List.of(
            result("bar", "rma", 2, 1),
            result("cel", "bar", 0, 1),
            result("rma", "cel", 3, 0)
        ));

        assertThat(table).containsExactly("bar", "rma", "cel");
    }

    @Test
    void draw_gives_one_point_each() {
        // bar 4 (win + draw), rma 1 (draw), cel 1 (loss + ... nothing).
        List<String> table = LeagueStandingsCalculator.table(List.of(
            result("bar", "rma", 1, 1),
            result("bar", "cel", 2, 0)
        ));

        assertThat(table).containsExactly("bar", "rma", "cel");
    }

    @Test
    void points_tie_broken_by_goal_difference() {
        // Circular round: everyone wins once and loses once (3 pts each).
        // GD decides: bar +2 (4-2), cel 0 (4-4), rma -2 (2-4).
        List<String> table = LeagueStandingsCalculator.table(List.of(
            result("bar", "cel", 4, 0),   // bar +4, cel -4
            result("rma", "bar", 2, 0),   // rma +2, bar -2
            result("cel", "rma", 4, 0)    // cel +4, rma -4
        ));

        assertThat(table).containsExactly("bar", "cel", "rma");
    }

    @Test
    void goal_difference_tie_broken_by_goals_scored() {
        // cel wins the mini-league (6 pts); bar and rma tie on 3 pts and GD 0,
        // but bar scored 3 to rma's 1 → GF decides their order.
        List<String> table = LeagueStandingsCalculator.table(List.of(
            result("bar", "cel", 3, 2),   // bar GF 3, GA 2
            result("cel", "bar", 1, 0),   // bar GF 3, GA 3 → GD 0
            result("rma", "cel", 1, 0),   // rma GF 1, GA 0
            result("cel", "rma", 1, 0)    // rma GF 1, GA 1 → GD 0
        ));

        assertThat(table).containsExactly("cel", "bar", "rma");
    }

    @Test
    void full_tie_falls_back_to_team_id_for_determinism() {
        // Two 1-1 draws between the pair: identical points/GD/GF.
        List<String> table = LeagueStandingsCalculator.table(List.of(
            result("zzz", "aaa", 1, 1),
            result("aaa", "zzz", 1, 1)
        ));

        assertThat(table).containsExactly("aaa", "zzz");
    }

    @Test
    void empty_results_yield_empty_table() {
        assertThat(LeagueStandingsCalculator.table(List.of())).isEmpty();
    }

    private static TeamMatchResult result(String home, String away, int hg, int ag) {
        return new TeamMatchResult(home, away, hg, ag);
    }
}
