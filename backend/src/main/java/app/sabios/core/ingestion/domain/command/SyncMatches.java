package app.sabios.core.ingestion.domain.command;

import app.sabios.shared.ddd.Command;

public record SyncMatches(String competitionCode) implements Command {
    public static SyncMatches of(String code) { return new SyncMatches(code); }
}
