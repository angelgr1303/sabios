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
    LocalDateTime kickoffAt
) implements Command {
}
