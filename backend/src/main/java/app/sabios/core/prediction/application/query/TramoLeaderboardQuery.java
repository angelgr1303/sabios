package app.sabios.core.prediction.application.query;

import app.sabios.core.prediction.application.scoring.MatchdayCompletion;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * Read-side query: the leaderboard for one season tramo (mini-league) of a
 * club league. Coexists with the full-season ({@code splits=1}) leaderboard —
 * the frontend lets the user switch between "Total" and each "Tramo N".
 *
 * <p>A tramo is a contiguous block of the competition's jornadas (see
 * {@link TramoWindowing}). This query sums each member's prediction points over
 * EVERY match of EVERY matchday in the tramo's window, within the league, then
 * ranks descending — the same "1224" ranking and stable {@code userId} tie-break
 * as {@link MatchdayLeaderboardQuery}, just over a wider window.</p>
 *
 * <p>World Cup leagues never use this: tramos are a club-only feature. With
 * {@code splits = 1} the only tramo spans the whole season and the result equals
 * the season total (restricted to matches that carry a matchday).</p>
 */
@Service
public class TramoLeaderboardQuery {

    private final PredictionRepository predictions;
    private final MatchdayCompletion matchdayCompletion;

    public TramoLeaderboardQuery(
        PredictionRepository predictions,
        MatchdayCompletion matchdayCompletion
    ) {
        this.predictions = predictions;
        this.matchdayCompletion = matchdayCompletion;
    }

    /**
     * The leaderboard of {@code leagueId} restricted to the matchdays of the
     * 1-based {@code tramoIndex} (under the league's {@code splits} count) for
     * {@code competitionCode}. Empty when the tramo is out of range, the
     * competition has no matchdays, or no predictions fall in the window.
     */
    public List<MatchdayLeaderboardEntry> tramoLeaderboard(
        String leagueId,
        String competitionCode,
        int splits,
        int tramoIndex
    ) {
        List<String> orderedMatchdays = matchdayCompletion.distinctMatchdays(competitionCode);
        List<String> tramoMatchdays =
            TramoWindowing.matchdaysForTramo(orderedMatchdays, splits, tramoIndex);
        if (tramoMatchdays.isEmpty()) {
            return List.of();
        }

        // Collect every match id across the tramo's matchdays so a single
        // aggregate query sums points over the whole window per user.
        List<String> matchIds = new ArrayList<>();
        for (String matchday : tramoMatchdays) {
            matchIds.addAll(matchdayCompletion.matchIdsOf(competitionCode, matchday));
        }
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
}
