package app.sabios.core.prediction.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;
import java.util.Set;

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

    // P2 — extended tournament-level predictions.
    public static final String FINAL_MATCHUP            = "final_matchup";            // FREE
    public static final String TOP_SCORER_TEAM          = "top_scorer_team";          // FREE
    public static final String SEMIFINALISTS            = "semifinalists";            // PLATINUM-only
    public static final String FIRST_ELIMINATED         = "first_eliminated";         // PLATINUM-only
    public static final String TOTAL_TOURNAMENT_GOALS   = "total_tournament_goals";   // PLATINUM-only
    public static final String FINAL_SCORE              = "final_score";              // PLATINUM-only

    private static final List<String> VALUES = List.of(
        MATCH_EXACT, GROUP_WINNER, TOURNAMENT_WINNER, TOP_SCORER,
        MVP, GOLDEN_GLOVE, REVELATION_TEAM, TOP_ASSISTER, MATCH_MVP, GROUP_THIRD,
        FINAL_MATCHUP, TOP_SCORER_TEAM, SEMIFINALISTS, FIRST_ELIMINATED,
        TOTAL_TOURNAMENT_GOALS, FINAL_SCORE
    );

    /**
     * Prediction types that require at least Liga PRO (PRO or PLATINUM) to use.
     * The advanced "reading-the-whole-tournament" picks (semifinalists,
     * first_eliminated, total_tournament_goals, match_mvp) AND final_score
     * are PLATINUM-only — see {@link #PLATINUM_ONLY_TYPES}.
     */
    private static final Set<String> PRO_ONLY_TYPES = Set.of(
        MVP, GOLDEN_GLOVE, REVELATION_TEAM, TOP_ASSISTER, GROUP_THIRD,
        // PLATINUM-only items are also "pro+" — included so a single isProOnly
        // check still gates them in FREE leagues.
        MATCH_MVP, SEMIFINALISTS, FIRST_ELIMINATED, TOTAL_TOURNAMENT_GOALS, FINAL_SCORE
    );

    /**
     * Prediction types reserved for PLATINUM leagues only. PRO leagues see
     * them locked with the PLATINUM upgrade upsell.
     */
    private static final Set<String> PLATINUM_ONLY_TYPES = Set.of(
        MATCH_MVP, SEMIFINALISTS, FIRST_ELIMINATED, TOTAL_TOURNAMENT_GOALS, FINAL_SCORE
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

    public static PredictionType of(String value)             { return new PredictionType(value); }
    public static PredictionType matchExact()                 { return new PredictionType(MATCH_EXACT); }
    public static PredictionType groupWinner()                { return new PredictionType(GROUP_WINNER); }
    public static PredictionType tournamentWinner()           { return new PredictionType(TOURNAMENT_WINNER); }
    public static PredictionType topScorer()                  { return new PredictionType(TOP_SCORER); }
    public static PredictionType mvp()                        { return new PredictionType(MVP); }
    public static PredictionType goldenGlove()                { return new PredictionType(GOLDEN_GLOVE); }
    public static PredictionType revelationTeam()             { return new PredictionType(REVELATION_TEAM); }
    public static PredictionType topAssister()                { return new PredictionType(TOP_ASSISTER); }
    public static PredictionType matchMvp()                   { return new PredictionType(MATCH_MVP); }
    public static PredictionType groupThird()                 { return new PredictionType(GROUP_THIRD); }
    public static PredictionType finalMatchup()               { return new PredictionType(FINAL_MATCHUP); }
    public static PredictionType topScorerTeam()              { return new PredictionType(TOP_SCORER_TEAM); }
    public static PredictionType semifinalists()              { return new PredictionType(SEMIFINALISTS); }
    public static PredictionType firstEliminated()            { return new PredictionType(FIRST_ELIMINATED); }
    public static PredictionType totalTournamentGoals()       { return new PredictionType(TOTAL_TOURNAMENT_GOALS); }
    public static PredictionType finalScore()                 { return new PredictionType(FINAL_SCORE); }

    // --- Queries ---------------------------------------------------------------

    public String value()                     { return value; }
    public boolean isMatchExact()             { return MATCH_EXACT.equals(value); }
    public boolean isGroupWinner()            { return GROUP_WINNER.equals(value); }
    public boolean isTournamentWinner()       { return TOURNAMENT_WINNER.equals(value); }
    public boolean isTopScorer()              { return TOP_SCORER.equals(value); }
    public boolean isMvp()                    { return MVP.equals(value); }
    public boolean isGoldenGlove()            { return GOLDEN_GLOVE.equals(value); }
    public boolean isRevelationTeam()         { return REVELATION_TEAM.equals(value); }
    public boolean isTopAssister()            { return TOP_ASSISTER.equals(value); }
    public boolean isMatchMvp()               { return MATCH_MVP.equals(value); }
    public boolean isGroupThird()             { return GROUP_THIRD.equals(value); }
    public boolean isFinalMatchup()           { return FINAL_MATCHUP.equals(value); }
    public boolean isTopScorerTeam()          { return TOP_SCORER_TEAM.equals(value); }
    public boolean isSemifinalists()          { return SEMIFINALISTS.equals(value); }
    public boolean isFirstEliminated()        { return FIRST_ELIMINATED.equals(value); }
    public boolean isTotalTournamentGoals()   { return TOTAL_TOURNAMENT_GOALS.equals(value); }
    public boolean isFinalScore()             { return FINAL_SCORE.equals(value); }

    /** True if this type requires at least Liga PRO (PRO or PLATINUM). */
    public boolean isProOnly()                { return PRO_ONLY_TYPES.contains(value); }

    /** True if this type requires Liga PLATINUM. */
    public boolean isPlatinumOnly()           { return PLATINUM_ONLY_TYPES.contains(value); }

    /** Static convenience: does {@code value} belong to {@link #PRO_ONLY_TYPES}? */
    public static boolean isProOnly(String value)      { return PRO_ONLY_TYPES.contains(value); }

    /** Static convenience: does {@code value} belong to {@link #PLATINUM_ONLY_TYPES}? */
    public static boolean isPlatinumOnly(String value) { return PLATINUM_ONLY_TYPES.contains(value); }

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
