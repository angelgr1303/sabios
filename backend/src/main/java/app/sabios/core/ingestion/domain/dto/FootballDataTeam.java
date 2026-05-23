package app.sabios.core.ingestion.domain.dto;

import java.util.List;

/**
 * Provider-agnostic snapshot of an upstream team payload.
 *
 * <p>{@code groupKey} is optional — for group-stage tournaments it is the
 * single letter A..H derived from the competition standings; for knockout-only
 * cups it may be {@code null}.
 *
 * <p>{@code squad} contains the full roster returned by the upstream
 * {@code /teams} endpoint (typically 26-39 players per national team).
 */
public record FootballDataTeam(
    Integer externalId,
    String code,
    String name,
    String crestUrl,
    String groupKey,
    List<FootballDataPlayer> squad
) {
}
