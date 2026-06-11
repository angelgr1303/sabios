package app.sabios.core.league.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when a PLATINUM league owner flips a reopen flag (globals or groups).
 *
 * <p>Consumed by the prediction context, which keys its lock/reveal/write-guard
 * decisions off the league's reopen state. Carries the scope
 * ({@link app.sabios.core.league.domain.model.LeagueReopenScope}) and the new
 * boolean so a listener can apply unlock/relock without reloading the league.</p>
 *
 * <p>SAFETY: this event only fires on an actual state change (the aggregate
 * no-ops when the flag is already at the requested value), and {@code reopened}
 * defaults to false everywhere — nothing reopens on its own.</p>
 */
public class LeagueReopenChanged extends DomainEvent<LeagueReopenChanged.Cmd> {

    public LeagueReopenChanged() {
        super();
    }

    public LeagueReopenChanged(String leagueId, String scope, boolean reopened) {
        super(new Cmd(leagueId, scope, reopened));
    }

    public String leagueId() {
        return command() != null ? command().leagueId() : null;
    }

    public String scope() {
        return command() != null ? command().scope() : null;
    }

    public boolean reopened() {
        return command() != null && command().reopened();
    }

    public record Cmd(String leagueId, String scope, boolean reopened) implements Command {}
}
