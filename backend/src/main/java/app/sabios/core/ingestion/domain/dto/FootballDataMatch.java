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
    String groupKey,
    // 90-minute (regular-time) goals — only populated by the provider for
    // knockout fixtures that ran into extra time / penalties; {@code null}
    // otherwise (group games, or knockouts settled inside 90'). Used to post the
    // knockout scoreline at 90' regardless of what happened afterwards.
    Integer regularHomeGoals,
    Integer regularAwayGoals,
    // How the match was settled, normalised to the domain vocabulary
    // ({@code regular} / {@code extra_time} / {@code penalty_shootout}); {@code null}
    // when not reported. Backs the prórroga / penaltis predictions.
    String duration,
    // Provider winner hint ({@code HOME_TEAM} / {@code AWAY_TEAM} / {@code DRAW});
    // lets knockouts decided after a level 90' (or extra time) resolve a winner.
    String winner,
    // football-data season id of the fixture. Jornada keys (MD1..) repeat every
    // season within a competition; without this the per-jornada lock would read
    // last season's MD1 as "already started" for this season's MD1.
    Integer seasonId
) {
}
