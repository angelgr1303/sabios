package app.sabios.core.tournament.domain.command.match;

import app.sabios.shared.ddd.Command;

import java.util.List;

/**
 * Carries the admin-provided post-match data applied via {@code Match#resolve}.
 *
 * <p>Used as the originating command of the {@code MatchResolved} domain event
 * so listeners (e.g. prediction scoring) can react after the resolution
 * commits. {@code id} is the match id.
 */
public record ResolveMatchData(
    String id,
    Integer totalCards,
    String motmPlayerId,
    List<String> scorerPlayerIds,
    List<String> assisterPlayerIds,
    String duration
) implements Command {
}
