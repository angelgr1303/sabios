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
    String bannerColor
) implements Command {
}
