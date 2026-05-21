package app.sabios.core.prediction.application.scoring;

/**
 * Port for looking up a finished match's final score.
 *
 * <p>Implementation lives in the tournament context (or an adapter wired at
 * merge time). For the prediction worktree to compile and tests to run, a
 * default no-op bean is provided in {@code PredictionModuleStub} —
 * <strong>TODO(merge): the leader replaces this with the real adapter.</strong>
 */
public interface MatchSnapshotProvider {

    MatchSnapshot find(String matchId);
}
