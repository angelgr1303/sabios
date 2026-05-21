package app.sabios.core.ingestion.domain.command;

import app.sabios.shared.ddd.Command;

public record SyncScorers(String competitionCode) implements Command {
    public static SyncScorers of(String code) { return new SyncScorers(code); }
}
