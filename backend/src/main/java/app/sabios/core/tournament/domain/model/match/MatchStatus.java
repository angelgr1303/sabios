package app.sabios.core.tournament.domain.model.match;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object for the lifecycle status of a {@link Match}.
 *
 * <p>Backed by a {@code String} column so new statuses can be introduced
 * without a schema migration. Validation happens at construction.
 */
@Embeddable
@Access(AccessType.FIELD)
public class MatchStatus {

    public static final String SCHEDULED = "scheduled";
    public static final String LIVE      = "live";
    public static final String FINISHED  = "finished";
    public static final String POSTPONED = "postponed";
    public static final String CANCELLED = "cancelled";

    private static final List<String> VALUES = List.of(SCHEDULED, LIVE, FINISHED, POSTPONED, CANCELLED);

    @Column(name = "status", length = 20, nullable = false)
    private String value;

    protected MatchStatus() {
        // Hibernate requires a no-arg ctor.
    }

    private MatchStatus(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid MatchStatus: " + value);
        }
        this.value = value;
    }

    public static MatchStatus scheduled() { return new MatchStatus(SCHEDULED); }
    public static MatchStatus live()      { return new MatchStatus(LIVE); }
    public static MatchStatus finished()  { return new MatchStatus(FINISHED); }
    public static MatchStatus postponed() { return new MatchStatus(POSTPONED); }
    public static MatchStatus cancelled() { return new MatchStatus(CANCELLED); }

    public static MatchStatus of(String value) { return new MatchStatus(value); }

    public boolean isScheduled() { return SCHEDULED.equals(value); }
    public boolean isLive()      { return LIVE.equals(value); }
    public boolean isFinished()  { return FINISHED.equals(value); }
    public boolean isPostponed() { return POSTPONED.equals(value); }
    public boolean isCancelled() { return CANCELLED.equals(value); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof MatchStatus other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
