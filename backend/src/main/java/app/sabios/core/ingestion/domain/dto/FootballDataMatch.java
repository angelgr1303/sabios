package app.sabios.core.ingestion.domain.dto;

import java.time.LocalDateTime;

/**
 * Provider-agnostic snapshot of an upstream match payload.
 *
 * <p>The {@code status} and {@code stage} fields are already mapped to the
 * domain vocabulary by the HTTP adapter so the sync handler does not need
 * to know about football-data.org's specific enums.
 */
public record FootballDataMatch(
    Integer externalId,
    LocalDateTime kickoffAt,
    String status,
    String stage,
    String matchday,
    Integer homeTeamExternalId,
    Integer awayTeamExternalId,
    Integer homeGoals,
    Integer awayGoals,
    String groupKey
) {
}
