package app.sabios.core.domain.command.example;

import app.sabios.shared.ddd.Command;

/**
 * Command to create a new {@code Example}.
 *
 * Style: Java record. Preferred for simple commands.
 */
public record CreateExample(String id, String name, int value) implements Command {
}
