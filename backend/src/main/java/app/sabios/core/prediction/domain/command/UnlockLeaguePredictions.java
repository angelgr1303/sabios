package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Clears {@code lockedAt} on a single league's predictions for a reopen
 * {@code scope} ({@code "globals"} or {@code "groups"}, per
 * {@link app.sabios.core.league.domain.model.LeagueReopenScope}), making them
 * editable again. Dispatched by the reopen listener when an owner reopens a
 * scope. Scoped to one league — never touches another league's rows.
 */
public record UnlockLeaguePredictions(String leagueId, String scope) implements Command {
}
