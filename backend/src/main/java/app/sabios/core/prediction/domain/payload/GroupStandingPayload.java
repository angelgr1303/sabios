package app.sabios.core.prediction.domain.payload;

/**
 * Actual 1st / 2nd / 3rd team for a group key, used to score the per-group
 * bets ({@code group_winner} → 1st + 2nd, {@code group_third} → 3rd).
 *
 * <p>This is a command input payload (not stored in the DB). {@code thirdTeamId}
 * is nullable — group_third is a PRO/PLATINUM-only bet, so admins may leave it
 * empty and only the 1st/2nd are scored.
 */
public record GroupStandingPayload(
    String groupKey,
    String firstTeamId,
    String secondTeamId,
    String thirdTeamId
) {
}
