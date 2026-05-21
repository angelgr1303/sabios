package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin operation: hard-delete a league bypassing the owner check
 * (which {@code DeleteLeague} enforces on the {@code League} aggregate).
 * Also drops every membership row attached to the league.
 */
public record ForceDeleteLeague(String leagueId) implements Command {}
