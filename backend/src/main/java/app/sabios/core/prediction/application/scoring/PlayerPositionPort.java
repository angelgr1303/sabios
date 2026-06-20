package app.sabios.core.prediction.application.scoring;

/**
 * Read-port that resolves a player's raw {@code position} string by id, so the
 * scoring engine can weight a {@code match_scorer} pick by position bucket
 * without importing the tournament {@code Player} aggregate directly.
 *
 * <p>Lives in the prediction context; the adapter (in
 * {@code prediction.infrastructure}) backs it with the tournament
 * {@code PlayerRepository}, mirroring {@link MatchSnapshotProvider} /
 * {@link MatchdayCompletion}. Keeps the dependency direction strict (tournament
 * never imports prediction).
 */
public interface PlayerPositionPort {

    /**
     * The raw provider position string for the player (e.g. "Goalkeeper",
     * "Centre-Back", "Offence"), or {@code null} if the player is unknown or has
     * no recorded position. Callers must treat {@code null} as "unknown" and fall
     * back gracefully — never throw, never score a correct pick as 0.
     */
    String positionOf(String playerId);
}
