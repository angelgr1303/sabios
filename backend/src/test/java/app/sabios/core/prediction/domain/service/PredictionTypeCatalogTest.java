package app.sabios.core.prediction.domain.service;

import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.tournament.domain.model.tournament.CompetitionFormat;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class PredictionTypeCatalogTest {

    /** Every defined PredictionType, as a non-regression guard for WC. */
    private static final Set<String> ALL_TYPES = Set.of(
        PredictionType.MATCH_EXACT, PredictionType.GROUP_WINNER, PredictionType.TOURNAMENT_WINNER,
        PredictionType.TOP_SCORER, PredictionType.FINAL_MATCHUP, PredictionType.TOP_SCORER_TEAM,
        PredictionType.MVP, PredictionType.GOLDEN_GLOVE, PredictionType.BEST_YOUNG_PLAYER,
        PredictionType.TOP_ASSISTER, PredictionType.GROUP_THIRD, PredictionType.SEMIFINALISTS,
        PredictionType.THIRD_PLACE, PredictionType.SILVER_BALL, PredictionType.MATCH_CARDS,
        PredictionType.MATCH_MVP, PredictionType.MATCH_SCORER, PredictionType.MATCH_ASSISTER,
        PredictionType.FINAL_SCORE,
        // Tie-break de eliminatorias (llegó con el KO del Mundial en main).
        PredictionType.MATCH_EXTRA_TIME_WINNER, PredictionType.MATCH_PENALTY_WINNER
    );

    @Test
    void worldCup_offers_the_full_type_set_unchanged() {
        assertThat(PredictionTypeCatalog.typesFor(CompetitionFormat.WC_GROUPS_KO))
            .containsExactlyInAnyOrderElementsOf(ALL_TYPES);
    }

    @Test
    void league_excludes_all_group_and_bracket_types() {
        Set<String> league = PredictionTypeCatalog.typesFor(CompetitionFormat.LEAGUE);
        assertThat(league).doesNotContain(
            PredictionType.GROUP_WINNER, PredictionType.GROUP_THIRD, PredictionType.SEMIFINALISTS,
            PredictionType.FINAL_MATCHUP, PredictionType.THIRD_PLACE, PredictionType.SILVER_BALL,
            PredictionType.FINAL_SCORE
        );
    }

    @Test
    void league_excludes_the_dropped_wc_globals() {
        // The club product drops the WC-shaped tournament/player globals in favour
        // of the final-table picks below. Note: TOP_ASSISTER is NOT dropped — it is
        // reused as a season-long club player prop (alongside COACH_SACKED, MONTH_MVP),
        // see PredictionTypeCatalog.LEAGUE_TYPES.
        Set<String> league = PredictionTypeCatalog.typesFor(CompetitionFormat.LEAGUE);
        assertThat(league).doesNotContain(
            PredictionType.TOURNAMENT_WINNER, PredictionType.MVP, PredictionType.BEST_YOUNG_PLAYER,
            PredictionType.TOP_SCORER_TEAM
        );
    }

    @Test
    void league_keeps_per_match_types_and_the_new_season_globals() {
        Set<String> league = PredictionTypeCatalog.typesFor(CompetitionFormat.LEAGUE);
        assertThat(league).contains(
            // Per-match
            PredictionType.MATCH_EXACT, PredictionType.MATCH_CARDS,
            PredictionType.MATCH_MVP, PredictionType.MATCH_SCORER,
            // Final-table globals
            PredictionType.LEAGUE_WINNER, PredictionType.LEAGUE_RUNNER_UP, PredictionType.LEAGUE_THIRD,
            PredictionType.LEAGUE_EUROPA, PredictionType.LEAGUE_CONFERENCE, PredictionType.LEAGUE_RELEGATION,
            PredictionType.LEAGUE_TABLE,
            // Reused player awards: Pichichi + Zamora
            PredictionType.TOP_SCORER, PredictionType.GOLDEN_GLOVE
        );
    }

    @Test
    void worldCup_does_not_offer_the_new_league_globals() {
        Set<String> wc = PredictionTypeCatalog.typesFor(CompetitionFormat.WC_GROUPS_KO);
        assertThat(wc).doesNotContain(
            PredictionType.LEAGUE_WINNER, PredictionType.LEAGUE_RUNNER_UP, PredictionType.LEAGUE_THIRD,
            PredictionType.LEAGUE_EUROPA, PredictionType.LEAGUE_CONFERENCE, PredictionType.LEAGUE_RELEGATION,
            PredictionType.LEAGUE_TABLE
        );
    }

    @Test
    void champions_extends_the_league_set_with_the_cup_final_globals() {
        Set<String> ko = PredictionTypeCatalog.typesFor(CompetitionFormat.LEAGUE_KO);
        Set<String> pd = PredictionTypeCatalog.typesFor(CompetitionFormat.LEAGUE);
        // Champions is a superset of LaLiga's set...
        assertThat(ko).containsAll(pd);
        // ...plus the knockout-final globals (semis / MVP of the season / final score)
        // and the per-match tie-break picks (prórroga / penaltis).
        assertThat(ko).contains(
            PredictionType.SEMIFINALISTS, PredictionType.MVP, PredictionType.FINAL_SCORE,
            PredictionType.MATCH_EXTRA_TIME_WINNER, PredictionType.MATCH_PENALTY_WINNER);
        // LaLiga itself must NOT gain those (PD unchanged: never extra time/penalties).
        assertThat(pd).doesNotContain(
            PredictionType.SEMIFINALISTS, PredictionType.MVP, PredictionType.FINAL_SCORE,
            PredictionType.MATCH_EXTRA_TIME_WINNER, PredictionType.MATCH_PENALTY_WINNER);
    }

    @Test
    void isAllowed_gates_group_winner_in_league_but_allows_in_wc() {
        assertThat(PredictionTypeCatalog.isAllowed(CompetitionFormat.WC_GROUPS_KO, PredictionType.GROUP_WINNER)).isTrue();
        assertThat(PredictionTypeCatalog.isAllowed(CompetitionFormat.LEAGUE, PredictionType.GROUP_WINNER)).isFalse();
    }
}
