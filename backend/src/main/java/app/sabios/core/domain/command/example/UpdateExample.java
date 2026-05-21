package app.sabios.core.domain.command.example;

import app.sabios.shared.ddd.Command;

public record UpdateExample(String id, String name, int value) implements Command {
}
