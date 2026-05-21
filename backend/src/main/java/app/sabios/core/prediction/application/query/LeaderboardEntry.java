package app.sabios.core.prediction.application.query;

/**
 * Read model: one row of a league leaderboard.
 *
 * <p>{@code displayName} is enriched at the application boundary from the
 * {@code user} bounded context. The HQL projection populates it with the
 * empty string and the service replaces it with the real name. The
 * {@code position} is also computed in-service after the HQL returns rows
 * sorted by points descending.
 *
 * <p><strong>TODO(merge):</strong> wire the user context call to populate
 * {@code displayName}.
 */
public class LeaderboardEntry {

    public String leagueId;
    public String userId;
    public String displayName;
    public Long points;
    public Integer position;

    public LeaderboardEntry() {
        // Allow construction without args for tests / serialization frameworks.
    }

    public LeaderboardEntry(String leagueId, String userId, String displayName, Long points, Integer position) {
        this.leagueId = leagueId;
        this.userId = userId;
        this.displayName = displayName;
        this.points = points;
        this.position = position;
    }
}
