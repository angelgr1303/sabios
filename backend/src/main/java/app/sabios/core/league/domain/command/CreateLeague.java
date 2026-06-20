package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to create a new league.
 *
 * <p>{@code crestEmoji} and {@code bannerColor} are optional cosmetic fields.
 * The {@code ownerUserId} is the user creating the league; an active
 * {@code Membership} with role={@code owner} is created in the same handler.</p>
 */
public record CreateLeague(
    String id,
    String name,
    String ownerUserId,
    String crestEmoji,
    String bannerColor,
    String competitionCode,
    boolean coinsEnabled,
    Integer splits
) implements Command {

    /**
     * Back-compat ctor for callers that predate club-competitions: defaults the
     * league to the World Cup ({@code competitionCode=null} → WC in the aggregate)
     * with coins off. Used by admin creation and existing tests.
     */
    public CreateLeague(String id, String name, String ownerUserId,
                        String crestEmoji, String bannerColor) {
        this(id, name, ownerUserId, crestEmoji, bannerColor, null, false, null);
    }

    /**
     * Back-compat ctor for callers that predate season splits: defaults to a
     * single full-season window ({@code splits=null} → 1 in the aggregate).
     */
    public CreateLeague(String id, String name, String ownerUserId,
                        String crestEmoji, String bannerColor,
                        String competitionCode, boolean coinsEnabled) {
        this(id, name, ownerUserId, crestEmoji, bannerColor, competitionCode, coinsEnabled, null);
    }
}
