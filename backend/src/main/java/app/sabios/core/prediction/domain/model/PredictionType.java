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

    // FREE tier.
    public static final String MATCH_EXACT        = "match_exact";
    public static final String GROUP_WINNER       = "group_winner";
    public static final String TOURNAMENT_WINNER  = "tournament_winner";
    public static final String TOP_SCORER         = "top_scorer";
    public static final String FINAL_MATCHUP      = "final_matchup";
    public static final String TOP_SCORER_TEAM    = "top_scorer_team";

    // PRO tier.
    public static final String MVP                = "mvp";
    public static final String GOLDEN_GLOVE       = "golden_glove";
    public static final String BEST_YOUNG_PLAYER  = "best_young_player";  // was revelation_team
    public static final String TOP_ASSISTER       = "top_assister";
    public static final String GROUP_THIRD        = "group_third";
    public static final String SEMIFINALISTS      = "semifinalists";

    // PLATINUM tier.
    public static final String THIRD_PLACE        = "third_place";
    public static final String SILVER_BALL        = "silver_ball";
    public static final String MATCH_CARDS        = "match_cards";
    public static final String MATCH_MVP          = "match_mvp";
    public static final String MATCH_SCORER       = "match_scorer";
    public static final String MATCH_ASSISTER     = "match_assister";
    public static final String FINAL_SCORE        = "final_score";
    // Knockout-only team picks, shown only when the predicted 90' score is a draw,
    // auto-resolved from football-data's score.duration + winner.
    // MATCH_EXTRA_TIME_WINNER (who wins in extra time) is PRO+; MATCH_PENALTY_WINNER
    // (who wins the shootout) is PLATINUM-only.
    public static final String MATCH_EXTRA_TIME_WINNER = "match_extra_time_winner";
    public static final String MATCH_PENALTY_WINNER    = "match_penalty_winner";

    // Club competition (LaLiga / Champions) season-long globals.
    // FREE: league_winner, league_runner_up. PRO: third, europa, relegation.
    // PLATINUM: conference, league_table. Reuse top_scorer (Pichichi) + golden_glove (Zamora).
    public static final String LEAGUE_WINNER      = "league_winner";
    public static final String LEAGUE_RUNNER_UP   = "league_runner_up";
    public static final String LEAGUE_THIRD       = "league_third";
    public static final String LEAGUE_EUROPA      = "league_europa";
    public static final String LEAGUE_CONFERENCE  = "league_conference";
    public static final String LEAGUE_RELEGATION  = "league_relegation";
    public static final String LEAGUE_TABLE       = "league_table";

    // Club competition (LaLiga / Champions) season-long player props (PLATINUM).
    // COACH_SACKED = first manager fired this season (targetId null).
    // MONTH_MVP    = player of the month; one prediction per month, distinguished
    //                by targetId = the month key "YYYY-MM".
    public static final String COACH_SACKED       = "coach_sacked";
    public static final String MONTH_MVP          = "month_mvp";

    private static final List<String> VALUES = List.of(
        MATCH_EXACT, GROUP_WINNER, TOURNAMENT_WINNER, TOP_SCORER, FINAL_MATCHUP, TOP_SCORER_TEAM,
        MVP, GOLDEN_GLOVE, BEST_YOUNG_PLAYER, TOP_ASSISTER, GROUP_THIRD, SEMIFINALISTS,
        THIRD_PLACE, SILVER_BALL, MATCH_CARDS, MATCH_MVP, MATCH_SCORER, MATCH_ASSISTER, FINAL_SCORE,
        LEAGUE_WINNER, LEAGUE_RUNNER_UP, LEAGUE_THIRD, LEAGUE_EUROPA, LEAGUE_CONFERENCE,
        LEAGUE_RELEGATION, LEAGUE_TABLE,
        COACH_SACKED, MONTH_MVP,
        MATCH_EXTRA_TIME_WINNER, MATCH_PENALTY_WINNER
    );

    /**
     * Prediction types that require at least Liga PRO (PRO or PLATINUM) to use.
     * PLATINUM-only items are also included here so a single {@code isProOnly}
     * check still gates them in FREE leagues.
     */
    private static final Set<String> PRO_ONLY_TYPES = Set.of(
        MVP, GOLDEN_GLOVE, BEST_YOUNG_PLAYER, TOP_ASSISTER, GROUP_THIRD, SEMIFINALISTS,
        // MATCH_EXTRA_TIME_WINNER (who wins in extra time) is the PRO+ knockout unlock.
        MATCH_EXTRA_TIME_WINNER,
        // PLATINUM-only items are also "pro+" gated.
        THIRD_PLACE, SILVER_BALL, MATCH_CARDS, MATCH_MVP, MATCH_SCORER, MATCH_ASSISTER, FINAL_SCORE,
        // Club competition PRO globals (league_winner + league_runner_up stay FREE).
        LEAGUE_THIRD, LEAGUE_EUROPA, LEAGUE_RELEGATION,
        // PLATINUM-only globals — like the other PLATINUM items, also pro+ gated.
        LEAGUE_CONFERENCE, LEAGUE_TABLE,
        // Club competition PLATINUM season player props (TOP_ASSISTER already gated above).
        COACH_SACKED, MONTH_MVP,
        MATCH_PENALTY_WINNER
    );

    /**
     * Prediction types reserved for PLATINUM leagues only. PRO leagues see
     * them locked with the PLATINUM upgrade upsell.
     */
    private static final Set<String> PLATINUM_ONLY_TYPES = Set.of(
        THIRD_PLACE, SILVER_BALL, MATCH_CARDS, MATCH_MVP, MATCH_SCORER, MATCH_ASSISTER, FINAL_SCORE,
        // Club competition PLATINUM globals + season props.
        LEAGUE_CONFERENCE, LEAGUE_TABLE, COACH_SACKED, MONTH_MVP,
        MATCH_PENALTY_WINNER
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
    public static PredictionType finalMatchup()               { return new PredictionType(FINAL_MATCHUP); }
    public static PredictionType topScorerTeam()              { return new PredictionType(TOP_SCORER_TEAM); }
    public static PredictionType mvp()                        { return new PredictionType(MVP); }
    public static PredictionType goldenGlove()                { return new PredictionType(GOLDEN_GLOVE); }
    public static PredictionType bestYoungPlayer()            { return new PredictionType(BEST_YOUNG_PLAYER); }
    public static PredictionType topAssister()                { return new PredictionType(TOP_ASSISTER); }
    public static PredictionType groupThird()                 { return new PredictionType(GROUP_THIRD); }
    public static PredictionType semifinalists()              { return new PredictionType(SEMIFINALISTS); }
    public static PredictionType thirdPlace()                 { return new PredictionType(THIRD_PLACE); }
    public static PredictionType silverBall()                 { return new PredictionType(SILVER_BALL); }
    public static PredictionType matchCards()                 { return new PredictionType(MATCH_CARDS); }
    public static PredictionType matchMvp()                   { return new PredictionType(MATCH_MVP); }
    public static PredictionType matchScorer()                { return new PredictionType(MATCH_SCORER); }
    public static PredictionType matchAssister()              { return new PredictionType(MATCH_ASSISTER); }
    public static PredictionType finalScore()                 { return new PredictionType(FINAL_SCORE); }
    public static PredictionType leagueWinner()               { return new PredictionType(LEAGUE_WINNER); }
    public static PredictionType leagueRunnerUp()             { return new PredictionType(LEAGUE_RUNNER_UP); }
    public static PredictionType leagueThird()                { return new PredictionType(LEAGUE_THIRD); }
    public static PredictionType leagueEuropa()               { return new PredictionType(LEAGUE_EUROPA); }
    public static PredictionType leagueConference()           { return new PredictionType(LEAGUE_CONFERENCE); }
    public static PredictionType leagueRelegation()           { return new PredictionType(LEAGUE_RELEGATION); }
    public static PredictionType leagueTable()                { return new PredictionType(LEAGUE_TABLE); }
    public static PredictionType coachSacked()                { return new PredictionType(COACH_SACKED); }
    public static PredictionType monthMvp()                   { return new PredictionType(MONTH_MVP); }
    public static PredictionType matchExtraTimeWinner()       { return new PredictionType(MATCH_EXTRA_TIME_WINNER); }
    public static PredictionType matchPenaltyWinner()         { return new PredictionType(MATCH_PENALTY_WINNER); }

    // --- Queries ---------------------------------------------------------------

    public String value()                     { return value; }
    public boolean isMatchExact()             { return MATCH_EXACT.equals(value); }
    public boolean isGroupWinner()            { return GROUP_WINNER.equals(value); }
    public boolean isTournamentWinner()       { return TOURNAMENT_WINNER.equals(value); }
    public boolean isTopScorer()              { return TOP_SCORER.equals(value); }
    public boolean isFinalMatchup()           { return FINAL_MATCHUP.equals(value); }
    public boolean isTopScorerTeam()          { return TOP_SCORER_TEAM.equals(value); }
    public boolean isMvp()                    { return MVP.equals(value); }
    public boolean isGoldenGlove()            { return GOLDEN_GLOVE.equals(value); }
    public boolean isBestYoungPlayer()        { return BEST_YOUNG_PLAYER.equals(value); }
    public boolean isTopAssister()            { return TOP_ASSISTER.equals(value); }
    public boolean isGroupThird()             { return GROUP_THIRD.equals(value); }
    public boolean isSemifinalists()          { return SEMIFINALISTS.equals(value); }
    public boolean isThirdPlace()             { return THIRD_PLACE.equals(value); }
    public boolean isSilverBall()             { return SILVER_BALL.equals(value); }
    public boolean isMatchCards()             { return MATCH_CARDS.equals(value); }
    public boolean isMatchMvp()               { return MATCH_MVP.equals(value); }
    public boolean isMatchScorer()            { return MATCH_SCORER.equals(value); }
    public boolean isMatchAssister()          { return MATCH_ASSISTER.equals(value); }
    public boolean isFinalScore()             { return FINAL_SCORE.equals(value); }
    public boolean isLeagueWinner()           { return LEAGUE_WINNER.equals(value); }
    public boolean isLeagueRunnerUp()         { return LEAGUE_RUNNER_UP.equals(value); }
    public boolean isLeagueThird()            { return LEAGUE_THIRD.equals(value); }
    public boolean isLeagueEuropa()           { return LEAGUE_EUROPA.equals(value); }
    public boolean isLeagueConference()       { return LEAGUE_CONFERENCE.equals(value); }
    public boolean isLeagueRelegation()       { return LEAGUE_RELEGATION.equals(value); }
    public boolean isLeagueTable()            { return LEAGUE_TABLE.equals(value); }
    public boolean isCoachSacked()            { return COACH_SACKED.equals(value); }
    public boolean isMonthMvp()               { return MONTH_MVP.equals(value); }

    /** True if this type is tied to a specific match (uses matchId as targetId). */
    public boolean isMatchLevel()             { return MATCH_EXACT.equals(value) || MATCH_MVP.equals(value) || MATCH_CARDS.equals(value) || MATCH_SCORER.equals(value)
                                                    || MATCH_ASSISTER.equals(value) || MATCH_EXTRA_TIME_WINNER.equals(value) || MATCH_PENALTY_WINNER.equals(value); }
    public boolean isMatchExtraTimeWinner()   { return MATCH_EXTRA_TIME_WINNER.equals(value); }
    public boolean isMatchPenaltyWinner()     { return MATCH_PENALTY_WINNER.equals(value); }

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
