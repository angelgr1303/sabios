package app.sabios.core.tournament.domain.command.match;

import app.sabios.shared.ddd.Command;

import java.time.LocalDateTime;

/**
 * Command to push a match's kickoff back and mark it postponed.
 */
public record PostponeMatch(String id, LocalDateTime newKickoffAt) implements Command {
}
