package app.sabios.core.application.command.example;

import app.sabios.core.domain.command.example.PublishExample;
import app.sabios.core.domain.model.example.Example;
import app.sabios.core.domain.model.example.ExampleRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class PublishExampleHandler implements CommandHandler<PublishExample> {

    private final ExampleRepository repository;

    public PublishExampleHandler(ExampleRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(PublishExample command) {
        Example example = repository.find(command.id());
        example.publish(command);
        repository.save(example);
        return null;
    }
}
