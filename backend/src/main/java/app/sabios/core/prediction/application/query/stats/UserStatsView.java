package app.sabios.core.prediction.application.query.stats;

/**
 * Global statistics for a user across all leagues.
 */
public class UserStatsView {

    public long totalPredictions;
    public double hitRate;
    public long totalPoints;
    public Integer bestPosition;
    public int currentStreak;
    public int longestStreak;

    public UserStatsView() {
    }

    public UserStatsView(long totalPredictions, double hitRate, long totalPoints, Integer bestPosition, int currentStreak, int longestStreak) {
        this.totalPredictions = totalPredictions;
        this.hitRate = hitRate;
        this.totalPoints = totalPoints;
        this.bestPosition = bestPosition;
        this.currentStreak = currentStreak;
        this.longestStreak = longestStreak;
    }
}
