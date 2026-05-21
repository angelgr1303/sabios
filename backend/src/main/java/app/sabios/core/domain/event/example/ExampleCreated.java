package app.sabios.core.domain.event.example;

import app.sabios.core.domain.command.example.CreateExample;
import app.sabios.shared.ddd.DomainEvent;

public class ExampleCreated extends DomainEvent<CreateExample> {

    public ExampleCreated() {
        super();
    }

    public ExampleCreated(CreateExample command) {
        super(command);
    }
}
