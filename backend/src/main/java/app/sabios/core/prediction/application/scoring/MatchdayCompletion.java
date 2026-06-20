package app.sabios.core.prediction.application.scoring;

import java.util.List;
import java.util.Optional;

/**
 * Read-port over the tournament context that tells the scoring handler which
 * matchday a match belongs to and whether that whole matchday is finished.
 *
 * <p>Lives in the prediction context (the adapter imports the tournament
 * {@code Match}); keeps {@code ScorePredictionsForMatchHandler} free of a direct
 * tournament edge. Used to emit {@code MatchdayScored} exactly once, when the
 * last fixture of a {@code (competitionCode, matchday)} finishes.</p>
 */
public interface MatchdayCompletion {

    /** The (competitionCode, matchday) a match belongs to, if the match exists. */
    Optional<MatchdayRef> matchdayOf(String matchId);

    /**
     * True when every match of {@code (competitionCode, matchday)} is FINISHED
     * (postponed / cancelled fixtures are excluded so a deferred game does not
     * block the bonus). False when none exist.
     */
    boolean isMatchdayFinished(String competitionCode, String matchday);

    /** Match ids belonging to {@code (competitionCode, matchday)}. */
    List<String> matchIdsOf(String competitionCode, String matchday);

    /**
     * The distinct matchday keys of {@code competitionCode}, in fixture order.
     * Used by the per-tramo leaderboard to derive the season's jornadas before
     * partitioning them into contiguous tramos. Empty when none exist.
     */
    List<String> distinctMatchdays(String competitionCode);

    /** Immutable (competitionCode, matchday) pair. */
    record MatchdayRef(String competitionCode, String matchday) {
    }
}
