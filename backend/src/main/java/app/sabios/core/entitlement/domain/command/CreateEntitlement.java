package app.sabios.core.entitlement.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to provision a default {@code free} entitlement for a freshly
 * created league.
 *
 * <p>Dispatched by {@code OnLeagueCreatedCreateEntitlementSpringListener}
 * after the {@code LeagueCreated} event commits.</p>
 */
public record CreateEntitlement(String id, String leagueId) implements Command {
}
