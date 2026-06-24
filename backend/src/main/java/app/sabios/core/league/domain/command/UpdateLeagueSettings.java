package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to update per-league configuration from the gear/settings menu.
 * Owner-only. {@code competitionCode} is intentionally absent — the competition
 * a league is bound to is immutable after creation.
 *
 * <p>{@code coinsEnabled} is a {@code Boolean} (nullable) so a partial update
 * can leave it untouched: only non-null fields are applied by the aggregate.</p>
 *
 * <p>{@code splits} (nullable {@code Integer}) is the number of season tramos
 * (1 = none, 3 or 4). Only meaningful for club leagues and only editable BEFORE
 * the season starts — the handler enforces the pre-start gate. Null leaves it
 * untouched.</p>
 *
 * <p>{@code allowedPurchases} (nullable CSV) is the comma-separated list of
 * coin-spend power-up types the owner permits (e.g.
 * {@code "sabotage,shield,repick,double_or_nothing,spy,paid_place"}). Null leaves
 * it untouched; an empty string means "none allowed". Editable ANY time (not a
 * pre-start setting).</p>
 */
public record UpdateLeagueSettings(
    String id,
    String requesterUserId,
    Boolean coinsEnabled,
    Integer splits,
    String allowedPurchases
) implements Command {

    /** Back-compat ctor for callers that only toggle coins. */
    public UpdateLeagueSettings(String id, String requesterUserId, Boolean coinsEnabled) {
        this(id, requesterUserId, coinsEnabled, null, null);
    }

    /** Back-compat ctor for callers that toggle coins + splits (no purchases). */
    public UpdateLeagueSettings(String id, String requesterUserId, Boolean coinsEnabled, Integer splits) {
        this(id, requesterUserId, coinsEnabled, splits, null);
    }

    public String leagueId() {
        return id;
    }
}
