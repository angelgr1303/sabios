package app.sabios.core.tournament.domain.command.tournament;

import app.sabios.shared.ddd.Command;

/**
 * Command to advance the singleton {@code Tournament} to a new stage.
 */
public record AdvanceTournamentStage(String id, String stage) implements Command {
}
