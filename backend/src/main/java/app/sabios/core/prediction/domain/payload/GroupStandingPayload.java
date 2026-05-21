package app.sabios.core.prediction.domain.payload;

/**
 * Actual 1st / 2nd team for a group key, used to score group winner predictions.
 *
 * <p>This is a command input payload (not stored in the DB).
 */
public record GroupStandingPayload(String groupKey, String firstTeamId, String secondTeamId) {
}
