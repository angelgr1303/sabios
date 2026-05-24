package app.sabios.core.prediction.application.query.stats;

import java.util.List;

/**
 * Per-league statistics for a user.
 */
public class UserLeagueStatsView {

    public String leagueId;
    public String leagueName;
    public long points;
    public int position;
    public long predictions;
    public double hitRate;
    public List<MatchdayPoints> pointsHistory;

    public UserLeagueStatsView() {
    }

    public UserLeagueStatsView(String leagueId, String leagueName, long points, int position, long predictions, double hitRate, List<MatchdayPoints> pointsHistory) {
        this.leagueId = leagueId;
        this.leagueName = leagueName;
        this.points = points;
        this.position = position;
        this.predictions = predictions;
        this.hitRate = hitRate;
        this.pointsHistory = pointsHistory;
    }

    public static class MatchdayPoints {
        public String matchday;
        public long points;

        public MatchdayPoints() {
        }

        public MatchdayPoints(String matchday, long points) {
            this.matchday = matchday;
            this.points = points;
        }
    }
}
