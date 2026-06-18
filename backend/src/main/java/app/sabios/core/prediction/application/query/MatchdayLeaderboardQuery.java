package app.sabios.core.prediction.application.query;

import app.sabios.core.prediction.application.scoring.MatchdayCompletion;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * Read-side query (C2): the per-matchday leaderboard for one league. Sums the
 * points a user earned from the predictions tied to that
 * {@code (competitionCode, matchday)}'s matches, within {@code leagueId}.
 *
 * <p>Exposed as a reusable Spring bean so the wallet bounded context can consume
 * it directly when awarding the per-matchday coin placement bonus
 * (top-3 → points × rate × position multiplier).
 *
 * <p><b>Ranking:</b> standard competition ranking ("1224") — tied users share a
 * position; the next position skips by the number of tied rows. Within a tie the
 * order is stable by {@code userId} ascending (the repository's secondary sort).
 */
@Service
public class MatchdayLeaderboardQuery {

    private final PredictionRepository predictions;
    private final MatchdayCompletion matchdayCompletion;

    public MatchdayLeaderboardQuery(
        PredictionRepository predictions,
        MatchdayCompletion matchdayCompletion
    ) {
        this.predictions = predictions;
        this.matchdayCompletion = matchdayCompletion;
    }

    /**
     * The matchday leaderboard for {@code leagueId} over the matches of
     * {@code (competitionCode, matchday)}, ordered by points descending. Empty
     * when the matchday has no matches or the league no predictions on them.
     */
    public List<MatchdayLeaderboardEntry> matchdayLeaderboard(String leagueId, String competitionCode, String matchday) {
        List<String> matchIds = matchdayCompletion.matchIdsOf(competitionCode, matchday);
        if (matchIds.isEmpty()) {
            return List.of();
        }
        List<Object[]> rows = predictions.matchdayPointsByUser(leagueId, matchIds);

        List<MatchdayLeaderboardEntry> out = new ArrayList<>(rows.size());
        int index = 0;          // 0-based position in the ordered list
        int position = 0;       // 1-based rank assigned (ties share)
        Integer previousPoints = null;
        for (Object[] row : rows) {
            String userId = (String) row[0];
            int points = ((Number) row[1]).intValue();
            index++;
            if (previousPoints == null || points != previousPoints) {
                position = index;       // standard "1224" ranking
            }
            previousPoints = points;
            out.add(new MatchdayLeaderboardEntry(userId, points, position));
        }
        return out;
    }

    /**
     * Distinct user ids that placed at least one prediction on a match of
     * {@code (competitionCode, matchday)} within {@code leagueId}. Consumed by the
     * wallet bounded context to award the prediction streak for "played this
     * matchday". Empty when the matchday has no matches.
     */
    public List<String> usersWhoPredicted(String leagueId, String competitionCode, String matchday) {
        List<String> matchIds = matchdayCompletion.matchIdsOf(competitionCode, matchday);
        if (matchIds.isEmpty()) {
            return List.of();
        }
        return predictions.findUserIdsWhoPredictedInLeagueForTargets(leagueId, matchIds);
    }
}
