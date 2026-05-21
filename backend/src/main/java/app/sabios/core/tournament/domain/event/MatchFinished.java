package app.sabios.core.tournament.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Forward-declaration placeholder. The real event lives in the tournament
 * bounded context (built by another agent).
 *
 * <p>The prediction scoring listener only needs the {@code matchId} — the
 * handler itself loads the final score via a {@code MatchSnapshotProvider}
 * port. Goal counts and winner team id are exposed here for callers that
 * already have them (so payload-rich events from the real implementation
 * remain compatible).
 */
public class MatchFinished extends DomainEvent<Command> {

    private final String matchId;
    private final int homeGoals;
    private final int awayGoals;
    private final String winnerTeamId;

    public MatchFinished() {
        super();
        this.matchId = null;
        this.homeGoals = 0;
        this.awayGoals = 0;
        this.winnerTeamId = null;
    }

    public MatchFinished(String matchId, int homeGoals, int awayGoals, String winnerTeamId) {
        super();
        this.matchId = matchId;
        this.homeGoals = homeGoals;
        this.awayGoals = awayGoals;
        this.winnerTeamId = winnerTeamId;
    }

    public String matchId()      { return matchId; }
    public int homeGoals()       { return homeGoals; }
    public int awayGoals()       { return awayGoals; }
    public String winnerTeamId() { return winnerTeamId; }
}
