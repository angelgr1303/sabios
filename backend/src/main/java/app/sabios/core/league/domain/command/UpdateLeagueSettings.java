package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to update per-league configuration from the gear/settings menu.
 * Owner-only. {@code competitionCode} is intentionally absent — the competition
 * a league is bound to is immutable after creation.
 *
 * <p>{@code coinsEnabled} is a {@code Boolean} (nullable) so a partial update
 * can leave it untouched: only non-null fields are applied by the aggregate.</p>
 */
public record UpdateLeagueSettings(
    String id,
    String requesterUserId,
    Boolean coinsEnabled
) implements Command {

    public String leagueId() {
        return id;
    }
}
