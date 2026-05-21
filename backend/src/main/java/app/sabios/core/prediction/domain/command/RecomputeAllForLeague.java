package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Manual rescue / admin command — recomputes points for every prediction in
 * a single league. Not used in the happy path; useful when scoring rules
 * change retroactively or a bug fix needs to retroactively re-score data.
 */
public record RecomputeAllForLeague(String leagueId) implements Command {
}
