package app.sabios.shared.ddd;

/**
 * Base class for business rule violations raised from domain code.
 *
 * Throwing a {@code DomainException} (or subclass) from a command handler
 * rolls back the current transaction. The global exception handler translates
 * it into a structured HTTP response with a {@code code} and {@code message}.
 */
public abstract class DomainException extends RuntimeException {

    private final String code;

    protected DomainException(String code, String message) {
        super(message);
        this.code = code;
    }

    public String code() {
        return code;
    }
}
