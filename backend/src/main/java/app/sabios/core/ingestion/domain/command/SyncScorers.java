package app.sabios.core.ingestion.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Triggers a refresh of player statistics (goals/assists) from the upstream
 * provider's {@code /scorers} endpoint.
 */
public record SyncScorers() implements Command {
}
