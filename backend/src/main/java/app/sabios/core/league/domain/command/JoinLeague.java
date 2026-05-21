package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to join an existing league via its invite code.
 *
 * <p>{@code id} is the new {@code Membership} aggregate's id. It is supplied
 * by the client (or the controller layer) so that the command remains
 * idempotent if retried.</p>
 */
public record JoinLeague(
    String id,
    String inviteCode,
    String userId
) implements Command {

    public String membershipId() {
        return id;
    }
}
