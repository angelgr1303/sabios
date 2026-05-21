package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to delete a league. Owner-only.
 *
 * <p>Hard-deletes the {@link app.sabios.core.league.domain.model.League} row and
 * publishes {@link app.sabios.core.league.domain.event.LeagueDeleted} so each
 * other bounded context can clean up its own rows (memberships, predictions,
 * entitlement, league_scoring_rule, checkout_session).</p>
 */
public record DeleteLeague(
    String id,
    String requesterUserId
) implements Command {

    public String leagueId() {
        return id;
    }
}
