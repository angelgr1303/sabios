package app.sabios.core.tournament.domain.command.tournament;

import app.sabios.shared.ddd.Command;

import java.time.LocalDate;

/**
 * Command to initialize a {@code Tournament} aggregate. The
 * {@code competitionCode} identifies which competition this row represents
 * (e.g. {@code WC}, {@code PD}). Multiple tournaments can coexist.
 */
public record InitializeTournament(
    String id,
    Integer externalId,
    String competitionCode,
    String name,
    LocalDate startDate,
    LocalDate endDate
) implements Command {
}
