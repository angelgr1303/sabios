package app.sabios.core.ingestion.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Triggers a refresh of all matches (scores, status, kickoffs) from the
 * upstream provider.
 */
public record SyncMatches() implements Command {
}
