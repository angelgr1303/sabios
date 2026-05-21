package app.sabios.core.ingestion.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Triggers a refresh of the participating teams from the upstream provider.
 */
public record SyncTeams() implements Command {
}
