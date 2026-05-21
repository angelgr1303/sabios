package app.sabios.core.ingestion.domain.dto;

/**
 * Provider-agnostic snapshot of an upstream top-scorer payload.
 */
public record FootballDataScorer(
    Integer playerExternalId,
    String playerName,
    Integer teamExternalId,
    int goals,
    int assists,
    int penalties
) {
}
