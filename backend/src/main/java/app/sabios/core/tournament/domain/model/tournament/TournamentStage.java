package app.sabios.core.tournament.domain.model.tournament;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object for the overall tournament progression.
 *
 * <p>Adds the {@code pre} and {@code finished} stages that bracket a {@link MatchStage}
 * lifecycle, so the {@link Tournament} aggregate can report a meaningful state
 * before the first kickoff and after the final whistle.
 */
@Embeddable
@Access(AccessType.FIELD)
public class TournamentStage {

    public static final String PRE          = "pre";
    public static final String GROUP        = "group";
    public static final String ROUND_OF_16  = "round_of_16";
    public static final String QUARTER      = "quarter";
    public static final String SEMI         = "semi";
    public static final String FINAL_STAGE  = "final";
    public static final String FINISHED     = "finished";

    private static final List<String> VALUES =
        List.of(PRE, GROUP, ROUND_OF_16, QUARTER, SEMI, FINAL_STAGE, FINISHED);

    @Column(name = "current_stage", length = 20, nullable = false)
    private String value;

    protected TournamentStage() {
        // Hibernate requires a no-arg ctor.
    }

    private TournamentStage(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid TournamentStage: " + value);
        }
        this.value = value;
    }

    public static TournamentStage pre()         { return new TournamentStage(PRE); }
    public static TournamentStage group()       { return new TournamentStage(GROUP); }
    public static TournamentStage roundOf16()   { return new TournamentStage(ROUND_OF_16); }
    public static TournamentStage quarter()     { return new TournamentStage(QUARTER); }
    public static TournamentStage semi()        { return new TournamentStage(SEMI); }
    public static TournamentStage finalStage()  { return new TournamentStage(FINAL_STAGE); }
    public static TournamentStage finished()    { return new TournamentStage(FINISHED); }

    public static TournamentStage of(String value) { return new TournamentStage(value); }

    public boolean isPre()         { return PRE.equals(value); }
    public boolean isGroup()       { return GROUP.equals(value); }
    public boolean isFinished()    { return FINISHED.equals(value); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof TournamentStage other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
