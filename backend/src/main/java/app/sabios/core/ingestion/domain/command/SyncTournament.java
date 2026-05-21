package app.sabios.core.ingestion.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Triggers a refresh of the singleton tournament metadata from the upstream
 * provider. If no tournament exists yet, the handler will initialize it.
 */
public record SyncTournament() implements Command {
}
