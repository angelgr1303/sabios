package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to rename a league. Owner-only.
 */
public record RenameLeague(
    String id,
    String requesterUserId,
    String name
) implements Command {

    public String leagueId() {
        return id;
    }
}
