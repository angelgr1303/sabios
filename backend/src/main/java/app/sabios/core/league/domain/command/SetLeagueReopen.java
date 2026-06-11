package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to flip a league's reopen flag. Owner-only and PLATINUM-only;
 * both checks are enforced inside the {@code League} aggregate.
 *
 * @param scope one of {@link app.sabios.core.league.domain.model.LeagueReopenScope}
 *              ({@code "globals"} or {@code "groups"})
 */
public record SetLeagueReopen(
    String leagueId,
    String requesterUserId,
    String scope,
    boolean reopened
) implements Command {
}
