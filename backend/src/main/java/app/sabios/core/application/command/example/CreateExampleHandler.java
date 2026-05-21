package app.sabios.core.application.command.example;

import app.sabios.core.domain.command.example.CreateExample;
import app.sabios.core.domain.model.example.Example;
import app.sabios.core.domain.model.example.ExampleRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Canonical command handler.
 *
 * Follows the <strong>load → mutate → save</strong> pattern. Business rules
 * live in the {@link Example} aggregate, not here.
 */
@Component
public class CreateExampleHandler implements CommandHandler<CreateExample> {

    private final ExampleRepository repository;

    public CreateExampleHandler(ExampleRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(CreateExample command) {
        Example example = new Example(command);
        repository.save(example);
        return null;
    }
}
