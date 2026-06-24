package app.sabios.core.prediction.domain.command;

import app.sabios.core.prediction.domain.payload.GroupStandingPayload;
import app.sabios.shared.ddd.Command;

import java.util.Map;

/**
 * Scores the per-group bets once a group's standings are known: the
 * {@code group_winner} bet (1st + 2nd) and the {@code group_third} bet (3rd).
 *
 * <p>Group standings are not in the football-data free feed, so an admin enters
 * them by hand (see {@code AdminScoringController}). The command can carry a
 * single group (e.g. right after group B ends) or every group at once;
 * predictions whose group key is absent from the map are left untouched.
 * Idempotent — re-running with the same standings is a no-op.
 *
 * @param standings groupKey → {@link GroupStandingPayload} (1st / 2nd / 3rd)
 */
public record ScoreGroupStandings(
    Map<String, GroupStandingPayload> standings
) implements Command {

    /**
     * Outcome of a scoring pass.
     *
     * @param scored predictions whose points were (re)computed
     * @param failed predictions skipped due to a corrupt payload (logged)
     */
    public record Result(int scored, int failed) {}
}
