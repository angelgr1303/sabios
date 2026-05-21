package app.sabios.core.application.query.example;

import app.sabios.core.domain.model.example.Example;

import java.time.LocalDateTime;

/**
 * Read model for {@code Example}.
 *
 * Rules for view models:
 * <ul>
 *   <li>Public fields — no getters/setters.</li>
 *   <li>Constructor takes the domain entity and copies the needed fields.</li>
 *   <li>No JPA annotations — this is a pure DTO projected via HQL.</li>
 * </ul>
 */
public class ExampleView {

    public String id;
    public String name;
    public int value;
    public String status;
    public LocalDateTime createdAt;
    public LocalDateTime updatedAt;

    public ExampleView(Example example) {
        this.id = example.id();
        this.name = example.name();
        this.value = example.value();
        this.status = example.status().value();
        this.createdAt = example.createdAt();
        this.updatedAt = example.updatedAt();
    }
}
