package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command for a user to voluntarily leave a league they belong to.
 *
 * <p>The leaving user must currently have an {@code active} membership in
 * the target league; otherwise a {@code NotMemberException} is thrown.</p>
 */
public record LeaveLeague(String id, String userId) implements Command {

    public String leagueId() {
        return id;
    }
}
