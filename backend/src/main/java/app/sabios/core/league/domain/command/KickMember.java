package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command for a league owner to kick a member.
 *
 * <p>Throws {@code NotLeagueOwnerException} if the {@code ownerUserId} is not
 * actually the owner of the league.</p>
 */
public record KickMember(
    String id,
    String ownerUserId,
    String memberUserId
) implements Command {

    public String leagueId() {
        return id;
    }
}
