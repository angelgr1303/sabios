package app.sabios.core.prediction.application.scoring;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Pure round-robin standings computation over a set of finished match results.
 *
 * <p>Classification: points (3 win / 1 draw / 0 loss), then goal difference,
 * then goals scored, then team id (alphabetical) as a stable last resort.
 *
 * <p>NOTE — deliberate simplification, flagged: real LaLiga breaks points ties
 * by <em>head-to-head</em> record first (then global GD/GF). The GD-first rule
 * used here matches most European leagues and is close enough for the porra;
 * an admin can always overrule a wrongly-broken tie via the existing
 * {@code resolve-season-prediction} endpoint.
 */
public final class LeagueStandingsCalculator {

    private LeagueStandingsCalculator() {
    }

    /** One finished match result, decoupled from the tournament-context aggregate. */
    public record TeamMatchResult(String homeTeamId, String awayTeamId, int homeGoals, int awayGoals) {
    }

    /**
     * The final ordered table (1st → last) for the given finished results.
     * Teams only enter the table through the results they played.
     */
    public static List<String> table(List<TeamMatchResult> results) {
        // LinkedHashMap keeps first-seen insertion order underneath the sort so
        // the output is deterministic for fully-tied teams.
        Map<String, Row> rows = new LinkedHashMap<>();
        for (TeamMatchResult r : results) {
            if (r.homeTeamId() == null || r.awayTeamId() == null) {
                continue;
            }
            Row home = rows.computeIfAbsent(r.homeTeamId(), Row::new);
            Row away = rows.computeIfAbsent(r.awayTeamId(), Row::new);
            home.add(r.homeGoals(), r.awayGoals());
            away.add(r.awayGoals(), r.homeGoals());
        }
        List<Row> table = new ArrayList<>(rows.values());
        table.sort(
            Comparator.comparingInt(Row::points).reversed()
                .thenComparing(Comparator.comparingInt(Row::goalDifference).reversed())
                .thenComparing(Comparator.comparingInt(Row::goalsFor).reversed())
                .thenComparing(Row::teamId)
        );
        return table.stream().map(Row::teamId).toList();
    }

    /** Mutable accumulator for one team's points / GD / GF. */
    private static final class Row {
        private final String teamId;
        private int points;
        private int goalsFor;
        private int goalsAgainst;

        private Row(String teamId) {
            this.teamId = teamId;
        }

        private void add(int scored, int conceded) {
            goalsFor += scored;
            goalsAgainst += conceded;
            if (scored > conceded) points += 3;
            else if (scored == conceded) points += 1;
        }

        private String teamId()        { return teamId; }
        private int points()           { return points; }
        private int goalsFor()         { return goalsFor; }
        private int goalDifference()   { return goalsFor - goalsAgainst; }
    }
}
