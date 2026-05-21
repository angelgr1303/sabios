package app.sabios.core.prediction.application.scoring;

/**
 * Read-only projection of a match used by the scoring engine.
 *
 * <p>This is intentionally a prediction-owned record so the scoring service
 * does not import the tournament aggregate. A future
 * {@code MatchSnapshotProvider} (to be wired by the leader at merge time)
 * will adapt {@code tournament.Match} into this record.
 */
public record MatchSnapshot(String matchId, int homeGoals, int awayGoals) {
}
