package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.application.query.example.ExampleView;
import app.sabios.core.domain.command.example.CreateExample;
import app.sabios.core.domain.command.example.PublishExample;
import app.sabios.core.domain.command.example.UpdateExample;
import app.sabios.core.infrastructure.domain.model.example.ExampleHibernateRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Canonical thin controller.
 *
 * <ul>
 *   <li>One-liner methods: build command from DTO → {@code bus.handle(command)}.</li>
 *   <li>No business logic.</li>
 *   <li>Reads go through the {@link ExampleHibernateRepository} view method directly.</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/admin/example")
@PreAuthorize("hasRole('ADMIN')")
public class ExampleAdminController {

    private final CommandBus bus;
    private final ExampleHibernateRepository repository;

    public ExampleAdminController(CommandBus bus, ExampleHibernateRepository repository) {
        this.bus = bus;
        this.repository = repository;
    }

    @GetMapping("/all")
    public List<ExampleView> all() {
        return repository.allAsView();
    }

    @GetMapping("/get/{id}")
    public ExampleView get(@PathVariable String id) {
        return new ExampleView(repository.find(id));
    }

    @PostMapping("/create")
    public Object create(@Valid @RequestBody CreateExampleRequest request) {
        return bus.handle(request.toCommand());
    }

    @PostMapping("/update")
    public Object update(@Valid @RequestBody UpdateExampleRequest request) {
        return bus.handle(request.toCommand());
    }

    @PostMapping("/publish/{id}")
    public Object publish(@PathVariable String id) {
        return bus.handle(new PublishExample(id));
    }

    // --- Request DTOs ----------------------------------------------------------

    public record CreateExampleRequest(
        @NotBlank String id,
        @NotBlank String name,
        @NotNull @Positive Integer value
    ) {
        public CreateExample toCommand() {
            return new CreateExample(id, name, value);
        }
    }

    public record UpdateExampleRequest(
        @NotBlank String id,
        @NotBlank String name,
        @NotNull @Positive Integer value
    ) {
        public UpdateExample toCommand() {
            return new UpdateExample(id, name, value);
        }
    }
}
