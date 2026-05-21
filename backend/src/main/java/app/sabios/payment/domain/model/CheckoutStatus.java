package app.sabios.payment.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object representing the lifecycle of a Stripe {@code CheckoutSession}.
 *
 * <p>Implemented as {@code @Embeddable} + {@code String} constants per the
 * skeleton's value-object convention. Never a Java {@code enum}.
 */
@Embeddable
@Access(AccessType.FIELD)
public class CheckoutStatus {

    public static final String PENDING   = "pending";
    public static final String COMPLETED = "completed";
    public static final String EXPIRED   = "expired";
    public static final String FAILED    = "failed";

    private static final List<String> VALUES = List.of(PENDING, COMPLETED, EXPIRED, FAILED);

    @Column(name = "status", length = 20, nullable = false)
    private String value;

    protected CheckoutStatus() {
        // Hibernate requires a no-arg ctor.
    }

    private CheckoutStatus(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid CheckoutStatus: " + value);
        }
        this.value = value;
    }

    // --- Factories -------------------------------------------------------------

    public static CheckoutStatus pending()   { return new CheckoutStatus(PENDING); }
    public static CheckoutStatus completed() { return new CheckoutStatus(COMPLETED); }
    public static CheckoutStatus expired()   { return new CheckoutStatus(EXPIRED); }
    public static CheckoutStatus failed()    { return new CheckoutStatus(FAILED); }

    public static CheckoutStatus of(String value) { return new CheckoutStatus(value); }

    // --- Queries ---------------------------------------------------------------

    public boolean isPending()   { return PENDING.equals(value); }
    public boolean isCompleted() { return COMPLETED.equals(value); }
    public boolean isExpired()   { return EXPIRED.equals(value); }
    public boolean isFailed()    { return FAILED.equals(value); }

    public String value() { return value; }

    // --- equals / hashCode -----------------------------------------------------

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof CheckoutStatus other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
