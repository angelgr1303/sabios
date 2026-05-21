package app.sabios.core.application.command.example;

import app.sabios.core.domain.command.example.UpdateExample;
import app.sabios.core.domain.model.example.Example;
import app.sabios.core.domain.model.example.ExampleRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class UpdateExampleHandler implements CommandHandler<UpdateExample> {

    private final ExampleRepository repository;

    public UpdateExampleHandler(ExampleRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(UpdateExample command) {
        Example example = repository.find(command.id());
        example.update(command);
        repository.save(example);
        return null;
    }
}
