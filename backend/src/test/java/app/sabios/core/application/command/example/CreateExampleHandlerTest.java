package app.sabios.core.application.command.example;

import app.sabios.core.domain.command.example.CreateExample;
import app.sabios.core.domain.model.example.Example;
import app.sabios.core.domain.model.example.ExampleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;

/**
 * Canonical handler test.
 *
 * <ul>
 *   <li>Mocks the repository.</li>
 *   <li>Dispatches the command through the handler directly.</li>
 *   <li>Verifies the aggregate state passed to {@code save()}.</li>
 * </ul>
 */
@ExtendWith(MockitoExtension.class)
class CreateExampleHandlerTest {

    @Mock
    private ExampleRepository repository;

    @Test
    void creates_example_in_draft_status() {
        var command = new CreateExample("550e8400-e29b-41d4-a716-446655440000", "Sample", 10);
        var handler = new CreateExampleHandler(repository);

        handler.handle(command);

        ArgumentCaptor<Example> captor = ArgumentCaptor.forClass(Example.class);
        verify(repository).save(captor.capture());

        Example saved = captor.getValue();
        assertThat(saved.id()).isEqualTo(command.id());
        assertThat(saved.name()).isEqualTo("Sample");
        assertThat(saved.value()).isEqualTo(10);
        assertThat(saved.status().isDraft()).isTrue();
    }
}
