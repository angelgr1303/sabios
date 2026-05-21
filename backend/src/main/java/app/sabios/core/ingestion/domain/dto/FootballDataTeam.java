package app.sabios.core.ingestion.domain.dto;

/**
 * Provider-agnostic snapshot of an upstream team payload.
 *
 * <p>{@code groupKey} is optional — for group-stage tournaments it is the
 * single letter A..H derived from the competition standings; for knockout-only
 * cups it may be {@code null}.
 */
public record FootballDataTeam(
    Integer externalId,
    String code,
    String name,
    String crestUrl,
    String groupKey
) {
}
