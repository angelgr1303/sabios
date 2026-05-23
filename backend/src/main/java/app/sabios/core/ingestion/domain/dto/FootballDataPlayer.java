package app.sabios.core.ingestion.domain.dto;

/**
 * Provider-agnostic snapshot of a single squad member inside an upstream team payload.
 */
public record FootballDataPlayer(
    Integer externalId,
    String name,
    String position
) {
}
