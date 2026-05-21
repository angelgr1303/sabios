package app.sabios.core.tournament.domain.command.match;

import app.sabios.shared.ddd.Command;

import java.time.LocalDateTime;

/**
 * Command to schedule a new match. The {@code matchday} is a free-form label
 * ({@code "MD1"}, {@code "R16"}, {@code "QF1"}, {@code "SF1"}, {@code "FINAL"})
 * matching football-data.org's vocabulary so listeners can join matches by it.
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
