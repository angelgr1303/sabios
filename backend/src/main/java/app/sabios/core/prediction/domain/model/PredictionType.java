package app.sabios.core.prediction.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object enumerating the kinds of predictions a user can make.
 *
 * <p>Per project conventions this is {@code @Embeddable} with {@code String}
 * constants — never a Java enum. New values can be added without a migration.
 */
@Embeddable
@Access(AccessType.FIELD)
public class PredictionType {

    // P0 — must work in MVP.
    public static final String MATCH_EXACT        = "match_exact";
    public static final String GROUP_WINNER       = "group_winner";
    public static final String TOURNAMENT_WINNER  = "tournament_winner";
    public static final String TOP_SCORER         = "top_scorer";

    // P1 / PRO — declared so payloads can be validated, no scoring logic in P0.
    public static final String MVP                = "mvp";
    public static final String GOLDEN_GLOVE       = "golden_glove";
    public static final String REVELATION_TEAM    = "revelation_team";
    public static final String TOP_ASSISTER       = "top_assister";
    public static final String MATCH_MVP          = "match_mvp";
    public static final String GROUP_THIRD        = "group_third";

    private static final List<String> VALUES = List.of(
        MATCH_EXACT, GROUP_WINNER, TOURNAMENT_WINNER, TOP_SCORER,
        MVP, GOLDEN_GLOVE, REVELATION_TEAM, TOP_ASSISTER, MATCH_MVP, GROUP_THIRD
    );

    @Column(name = "type", length = 32, nullable = false)
    private String value;

    protected PredictionType() {
        // Hibernate requires a no-arg ctor.
    }

    private PredictionType(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid PredictionType: " + value);
        }
        this.value = value;
    }

    // --- Factories -------------------------------------------------------------

    public static PredictionType of(String value)        { return new PredictionType(value); }
    public static PredictionType matchExact()            { return new PredictionType(MATCH_EXACT); }
    public static PredictionType groupWinner()           { return new PredictionType(GROUP_WINNER); }
    public static PredictionType tournamentWinner()      { return new PredictionType(TOURNAMENT_WINNER); }
    public static PredictionType topScorer()             { return new PredictionType(TOP_SCORER); }
    public static PredictionType mvp()                   { return new PredictionType(MVP); }
    public static PredictionType goldenGlove()           { return new PredictionType(GOLDEN_GLOVE); }
    public static PredictionType revelationTeam()        { return new PredictionType(REVELATION_TEAM); }
    public static PredictionType topAssister()           { return new PredictionType(TOP_ASSISTER); }
    public static PredictionType matchMvp()              { return new PredictionType(MATCH_MVP); }
    public static PredictionType groupThird()            { return new PredictionType(GROUP_THIRD); }

    // --- Queries ---------------------------------------------------------------

    public String value()                 { return value; }
    public boolean isMatchExact()         { return MATCH_EXACT.equals(value); }
    public boolean isGroupWinner()        { return GROUP_WINNER.equals(value); }
    public boolean isTournamentWinner()   { return TOURNAMENT_WINNER.equals(value); }
    public boolean isTopScorer()          { return TOP_SCORER.equals(value); }
    public boolean isMvp()                { return MVP.equals(value); }
    public boolean isGoldenGlove()        { return GOLDEN_GLOVE.equals(value); }
    public boolean isRevelationTeam()     { return REVELATION_TEAM.equals(value); }
    public boolean isTopAssister()        { return TOP_ASSISTER.equals(value); }
    public boolean isMatchMvp()           { return MATCH_MVP.equals(value); }
    public boolean isGroupThird()         { return GROUP_THIRD.equals(value); }

    // --- equals / hashCode -----------------------------------------------------

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof PredictionType other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
