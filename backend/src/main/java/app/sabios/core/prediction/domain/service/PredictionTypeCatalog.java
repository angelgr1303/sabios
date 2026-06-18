package app.sabios.core.prediction.domain.service;

import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.tournament.domain.model.tournament.CompetitionFormat;

import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Decides which {@link PredictionType}s are offered for a given competition
 * {@link CompetitionFormat}. The single source of truth shared by the write-guard
 * ({@code PlacePredictionHandler}) and any type-catalog read surface, so the set
 * can't drift.
 *
 * <ul>
 *   <li>{@code wc_groups_ko} (World Cup) → the full historical set, unchanged.</li>
 *   <li>{@code league} / {@code league_ko} (LaLiga / Champions) → season-long
 *       globals + per-jornada per-match types, with NO group/bracket types
 *       (a round-robin league has no groups, finalists or 3rd-place match).</li>
 * </ul>
 *
 * <p>Operates on the format VALUE string to avoid a hard cross-context type edge;
 * resolve it via the {@code LeagueCompetition} port.</p>
 */
public final class PredictionTypeCatalog {

    private PredictionTypeCatalog() {
    }

    /** The complete World Cup set — every defined PredictionType. */
    private static final Set<String> WC_TYPES = Set.of(
        PredictionType.MATCH_EXACT, PredictionType.GROUP_WINNER, PredictionType.TOURNAMENT_WINNER,
        PredictionType.TOP_SCORER, PredictionType.FINAL_MATCHUP, PredictionType.TOP_SCORER_TEAM,
        PredictionType.MVP, PredictionType.GOLDEN_GLOVE, PredictionType.BEST_YOUNG_PLAYER,
        PredictionType.TOP_ASSISTER, PredictionType.GROUP_THIRD, PredictionType.SEMIFINALISTS,
        PredictionType.THIRD_PLACE, PredictionType.SILVER_BALL, PredictionType.MATCH_CARDS,
        PredictionType.MATCH_MVP, PredictionType.MATCH_SCORER, PredictionType.FINAL_SCORE
    );

    /**
     * Club competitions (LaLiga / Champions): season globals + per-match types.
     *
     * <p>Globals are the final-table picks (winner / runner-up / 3rd / Europa /
     * Conference / relegation / full table) plus the Pichichi ({@code top_scorer})
     * and Zamora ({@code golden_glove}) player awards. Excludes every WC-bracket
     * global (group_winner, group_third, semifinalists, final_matchup, third_place,
     * silver_ball, final_score, tournament_winner) and the WC-only player globals
     * the club product dropped (mvp, best_young_player, top_assister, top_scorer_team).
     */
    private static final Set<String> LEAGUE_TYPES = Set.of(
        // Per-jornada per-match
        PredictionType.MATCH_EXACT, PredictionType.MATCH_CARDS,
        PredictionType.MATCH_MVP, PredictionType.MATCH_SCORER,
        // Season-long final-table globals
        PredictionType.LEAGUE_WINNER, PredictionType.LEAGUE_RUNNER_UP, PredictionType.LEAGUE_THIRD,
        PredictionType.LEAGUE_EUROPA, PredictionType.LEAGUE_CONFERENCE, PredictionType.LEAGUE_RELEGATION,
        PredictionType.LEAGUE_TABLE,
        // Reused player-award globals: Pichichi + Zamora
        PredictionType.TOP_SCORER, PredictionType.GOLDEN_GLOVE,
        // Season-long player props: top assister, first coach sacked, player of the month
        PredictionType.TOP_ASSISTER, PredictionType.COACH_SACKED, PredictionType.MONTH_MVP
    );

    /** Returns the set of allowed prediction type values for a competition format value. */
    public static Set<String> typesFor(String formatValue) {
        if (CompetitionFormat.WC_GROUPS_KO.equals(formatValue)) {
            return new LinkedHashSet<>(WC_TYPES);
        }
        // league + league_ko (and any future club format) share the league set.
        return new LinkedHashSet<>(LEAGUE_TYPES);
    }

    /** True when {@code type} is allowed under the given competition format value. */
    public static boolean isAllowed(String formatValue, String type) {
        return typesFor(formatValue).contains(type);
    }
}
