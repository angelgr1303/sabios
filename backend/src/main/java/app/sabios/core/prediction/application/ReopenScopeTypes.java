package app.sabios.core.prediction.application;

import app.sabios.core.league.domain.model.LeagueReopenScope;
import app.sabios.core.prediction.domain.model.PredictionType;

import java.util.List;

/**
 * Maps a reopen {@link LeagueReopenScope} to the set of {@link PredictionType}
 * values it covers, so the unlock/relock handlers operate on exactly the same
 * types the lock handlers do.
 *
 * <ul>
 *   <li>{@code globals} → the tournament-wide types locked by
 *       {@code LockTournamentPredictionsHandler} (winner, top scorer, MVP, …).
 *       Match-bound types ({@code match_*}) are NOT included — they lock per
 *       match at their own kickoff and are not part of the reopen feature.</li>
 *   <li>{@code groups} → the per-group bets ({@code group_winner} /
 *       {@code group_third}).</li>
 * </ul>
 */
public final class ReopenScopeTypes {

    /**
     * Tournament-wide (global) types — kept in sync with
     * {@code LockTournamentPredictionsHandler.TOURNAMENT_TYPES}.
     */
    public static final List<String> GLOBAL_TYPES = List.of(
        PredictionType.TOURNAMENT_WINNER, PredictionType.TOP_SCORER, PredictionType.TOP_SCORER_TEAM,
        PredictionType.MVP, PredictionType.GOLDEN_GLOVE, PredictionType.BEST_YOUNG_PLAYER, PredictionType.TOP_ASSISTER,
        PredictionType.FINAL_MATCHUP, PredictionType.SEMIFINALISTS,
        PredictionType.THIRD_PLACE, PredictionType.SILVER_BALL, PredictionType.FINAL_SCORE
    );

    /** Per-group bet types. */
    public static final List<String> GROUP_TYPES = List.of(
        PredictionType.GROUP_WINNER, PredictionType.GROUP_THIRD
    );

    private ReopenScopeTypes() {
    }

    /**
     * The prediction types covered by a reopen scope. An unknown scope yields
     * an empty list (no rows touched) — fail safe.
     */
    public static List<String> forScope(String scope) {
        if (LeagueReopenScope.GLOBALS.equals(scope)) {
            return GLOBAL_TYPES;
        }
        if (LeagueReopenScope.GROUPS.equals(scope)) {
            return GROUP_TYPES;
        }
        return List.of();
    }
}
