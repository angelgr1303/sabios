package app.sabios.core.domain.event.example;

import app.sabios.core.domain.command.example.PublishExample;
import app.sabios.shared.ddd.DomainEvent;

public class ExamplePublished extends DomainEvent<PublishExample> {

    public ExamplePublished() {
        super();
    }

    public ExamplePublished(PublishExample command) {
        super(command);
    }
}
