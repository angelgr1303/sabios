package app.sabios.core.tournament.domain.model.match;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object for the bracket position of a {@link Match}.
 *
 * <p>Backed by a {@code String} column to mirror football-data.org's stage
 * vocabulary without coupling the domain to a Java enum.
 */
@Embeddable
@Access(AccessType.FIELD)
public class MatchStage {

    public static final String GROUP        = "group";
    public static final String ROUND_OF_32  = "round_of_32";
    public static final String ROUND_OF_16  = "round_of_16";
    public static final String QUARTER      = "quarter";
    public static final String SEMI         = "semi";
    public static final String FINAL_STAGE  = "final";

    private static final List<String> VALUES = List.of(GROUP, ROUND_OF_32, ROUND_OF_16, QUARTER, SEMI, FINAL_STAGE);

    @Column(name = "stage", length = 20, nullable = false)
    private String value;

    protected MatchStage() {
        // Hibernate requires a no-arg ctor.
    }

    private MatchStage(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid MatchStage: " + value);
        }
        this.value = value;
    }

    public static MatchStage group()       { return new MatchStage(GROUP); }
    public static MatchStage roundOf32()   { return new MatchStage(ROUND_OF_32); }
    public static MatchStage roundOf16()   { return new MatchStage(ROUND_OF_16); }
    public static MatchStage quarter()     { return new MatchStage(QUARTER); }
    public static MatchStage semi()        { return new MatchStage(SEMI); }
    public static MatchStage finalStage()  { return new MatchStage(FINAL_STAGE); }

    public static MatchStage of(String value) { return new MatchStage(value); }

    public boolean isGroup()       { return GROUP.equals(value); }
    public boolean isRoundOf32()   { return ROUND_OF_32.equals(value); }
    public boolean isRoundOf16()   { return ROUND_OF_16.equals(value); }
    public boolean isQuarter()     { return QUARTER.equals(value); }
    public boolean isSemi()        { return SEMI.equals(value); }
    public boolean isFinal()       { return FINAL_STAGE.equals(value); }

    public boolean isKnockout() {
        return ROUND_OF_32.equals(value)
            || ROUND_OF_16.equals(value)
            || QUARTER.equals(value)
            || SEMI.equals(value)
            || FINAL_STAGE.equals(value);
    }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof MatchStage other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
