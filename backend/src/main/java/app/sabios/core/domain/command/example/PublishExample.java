package app.sabios.core.domain.command.example;

import app.sabios.shared.ddd.Command;

public record PublishExample(String id) implements Command {
}
