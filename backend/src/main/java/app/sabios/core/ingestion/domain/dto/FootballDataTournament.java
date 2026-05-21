package app.sabios.core.ingestion.domain.dto;

import java.time.LocalDate;

/**
 * Provider-agnostic snapshot of an upstream tournament/competition payload.
 */
public record FootballDataTournament(
    Integer externalId,
    String name,
    LocalDate startDate,
    LocalDate endDate,
    Integer currentMatchday
) {
}
