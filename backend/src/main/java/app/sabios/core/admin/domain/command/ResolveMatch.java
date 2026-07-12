package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

import java.util.List;

/**
 * Admin operation: attach post-match data (total cards, MOTM player and/or
 * goalscorers) to a finished match. All fields are optional so the admin can
 * fill them one at a time.
 */
public record ResolveMatch(
    String matchId,
    Integer totalCards,
    String motmPlayerId,
    List<String> scorerPlayerIds,
    List<String> assisterPlayerIds,
    String duration
) implements Command {}
