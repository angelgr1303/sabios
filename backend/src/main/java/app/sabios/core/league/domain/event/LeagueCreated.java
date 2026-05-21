package app.sabios.core.league.domain.event;

import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Raised when a new league is created.
 *
 * <p>The entitlement context listens to this to provision a default
 * {@code free} entitlement (see {@code OnLeagueCreatedCreateEntitlementSpringListener}).</p>
 */
public class LeagueCreated extends DomainEvent<CreateLeague> {

    public LeagueCreated() {
        super();
    }

    public LeagueCreated(CreateLeague command) {
        super(command);
    }

    public String leagueId() {
        return command() != null ? command().id() : null;
    }
}
