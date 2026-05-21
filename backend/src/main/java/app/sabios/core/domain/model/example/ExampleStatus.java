package app.sabios.core.domain.model.example;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object representing the lifecycle status of an {@code Example}.
 *
 * <p><strong>IMPORTANT:</strong> This is how we implement enums in the backend —
 * an {@code @Embeddable} class with {@code String} constants. We do not use Java
 * {@code enum} for domain values, because adding a new value to a Java enum
 * requires a recompile of every client, whereas a String-backed value object
 * is trivially extensible and serializes to a simple column.
 *
 * Validation happens in the constructor — invalid values are rejected at the
 * domain boundary.
 */
@Embeddable
@Access(AccessType.FIELD)
public class ExampleStatus {

    public static final String DRAFT     = "draft";
    public static final String PUBLISHED = "published";
    public static final String ARCHIVED  = "archived";

    private static final List<String> VALUES = List.of(DRAFT, PUBLISHED, ARCHIVED);

    @Column(name = "status", length = 20, nullable = false)
    private String value;

    protected ExampleStatus() {
        // Hibernate requires a no-arg ctor.
    }

    private ExampleStatus(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid ExampleStatus: " + value);
        }
        this.value = value;
    }

    // --- Factories -------------------------------------------------------------

    public static ExampleStatus draft()     { return new ExampleStatus(DRAFT); }
    public static ExampleStatus published() { return new ExampleStatus(PUBLISHED); }
    public static ExampleStatus archived()  { return new ExampleStatus(ARCHIVED); }

    public static ExampleStatus of(String value) { return new ExampleStatus(value); }

    // --- Queries ---------------------------------------------------------------

    public boolean isDraft()     { return DRAFT.equals(value); }
    public boolean isPublished() { return PUBLISHED.equals(value); }
    public boolean isArchived()  { return ARCHIVED.equals(value); }

    public String value() { return value; }

    // --- equals / hashCode -----------------------------------------------------

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof ExampleStatus other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
