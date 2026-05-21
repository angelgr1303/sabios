package app.sabios.core.tournament.domain.command.tournament;

import app.sabios.shared.ddd.Command;

import java.time.LocalDate;

/**
 * Command to initialize the singleton {@code Tournament} aggregate.
 */
public record InitializeTournament(
    String id,
    Integer externalId,
    String name,
    LocalDate startDate,
    LocalDate endDate
) implements Command {
}
