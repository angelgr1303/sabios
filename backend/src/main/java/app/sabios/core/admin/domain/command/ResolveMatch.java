package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin operation: attach post-match data (total cards and/or MOTM player)
 * to a finished match. Both fields are optional so the admin can fill one
 * at a time.
 */
public record ResolveMatch(String matchId, Integer totalCards, String motmPlayerId) implements Command {}
