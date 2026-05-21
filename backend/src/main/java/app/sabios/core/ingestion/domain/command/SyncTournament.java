package app.sabios.core.ingestion.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Triggers a refresh of tournament metadata from the upstream provider for
 * a given competition code (e.g. {@code WC}, {@code PD}, {@code PL}).
 * The handler initializes the tournament if it doesn't exist yet.
 */
public record SyncTournament(String competitionCode) implements Command {

    public static SyncTournament of(String code) {
        return new SyncTournament(code);
    }
}
