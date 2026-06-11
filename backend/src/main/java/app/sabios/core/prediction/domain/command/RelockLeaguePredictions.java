package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Sets {@code lockedAt = now} on a single league's predictions for a reopen
 * {@code scope} ({@code "globals"} or {@code "groups"}, per
 * {@link app.sabios.core.league.domain.model.LeagueReopenScope}), re-closing
 * them. Dispatched by the reopen listener when an owner turns a previously
 * reopened scope back off. Scoped to one league — never touches another
 * league's rows.
 */
public record RelockLeaguePredictions(String leagueId, String scope) implements Command {
}
