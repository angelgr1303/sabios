package app.sabios.core.tournament.domain.command.match;

import app.sabios.shared.ddd.Command;

import java.time.LocalDateTime;

/**
 * Command to schedule a new match. The {@code matchday} is a free-form label
 * ({@code "MD1"}, {@code "R32"}, {@code "R16"}, {@code "QF"}, {@code "SF"},
 * {@code "FINAL"}) derived from football-data.org's stage so listeners can join
 * matches by it.
 */
public record ScheduleMatch(
    String id,
    Integer externalId,
    String matchday,
    String stage,
    String homeTeamId,
    String awayTeamId,
    LocalDateTime kickoffAt,
    String competitionCode,
    // football-data season id — scopes jornada keys (MD1 repeats every season).
    Integer seasonId
) implements Command {

    /** Back-compat ctor for callers that predate multi-competition: defaults to WC. */
    public ScheduleMatch(String id, Integer externalId, String matchday, String stage,
                         String homeTeamId, String awayTeamId, LocalDateTime kickoffAt) {
        this(id, externalId, matchday, stage, homeTeamId, awayTeamId, kickoffAt, "WC", null);
    }

    /** Back-compat ctor for callers that predate season scoping. */
    public ScheduleMatch(String id, Integer externalId, String matchday, String stage,
                         String homeTeamId, String awayTeamId, LocalDateTime kickoffAt,
                         String competitionCode) {
        this(id, externalId, matchday, stage, homeTeamId, awayTeamId, kickoffAt, competitionCode, null);
    }
}
