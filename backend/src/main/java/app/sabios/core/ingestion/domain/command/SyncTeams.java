package app.sabios.core.ingestion.domain.command;

import app.sabios.shared.ddd.Command;

public record SyncTeams(String competitionCode) implements Command {
    public static SyncTeams of(String code) { return new SyncTeams(code); }
}
