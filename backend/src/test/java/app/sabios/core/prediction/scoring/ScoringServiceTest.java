package app.sabios.core.prediction.scoring;

import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.scoring.MatchSnapshot;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.core.prediction.domain.payload.GroupThirdPayload;
import app.sabios.core.prediction.domain.payload.GroupWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
import app.sabios.core.prediction.domain.payload.TournamentWinnerPayload;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for {@link ScoringService}.
 *
 * <p>Covers:
 * <ul>
 *   <li>match_exact — exact score, winner-only, draw-only, miss</li>
 *   <li>joker ×2 multiplier</li>
 *   <li>group_winner — 1st, 2nd, both, none</li>
 *   <li>tournament_winner</li>
 *   <li>top_scorer</li>
 * </ul>
 */
class ScoringServiceTest {

    private ScoringService scoringService;
    private PredictionPayloads payloads;

    @BeforeEach
    void setUp() {
        payloads = new PredictionPayloads(new ObjectMapper());
        scoringService = new ScoringService(new InMemoryRules(defaultRules()), new NoOpLeagueRules(), payloads,
            TestStakeMultiplierProvider.absent(), TestPlayerPositionProvider.absent());
        // force-load rules
        scoringService.refresh();
    }

    private static List<ScoringRule> defaultRules() {
        List<ScoringRule> rules = new ArrayList<>();
        rules.add(rule(ScoringService.K_MATCH_EXACT_SCORE, 5));
        rules.add(rule(ScoringService.K_MATCH_WINNER_ONLY, 2));
        rules.add(rule(ScoringService.K_MATCH_DRAW_ONLY, 2));
        rules.add(rule(ScoringService.K_GROUP_WINNER_1ST_CORRECT, 4));
        rules.add(rule(ScoringService.K_GROUP_WINNER_2ND_CORRECT, 3));
        rules.add(rule(ScoringService.K_GROUP_WINNER_3RD_CORRECT, 2));
        rules.add(rule(ScoringService.K_GROUP_WINNER_BOTH_CORRECT, 3));
        rules.add(rule(ScoringService.K_TOURNAMENT_WINNER, 25));
        rules.add(rule(ScoringService.K_TOP_SCORER, 15));
        rules.add(rule(ScoringService.K_MVP, 15));
        rules.add(rule(ScoringService.K_GOLDEN_GLOVE, 12));
        rules.add(rule(ScoringService.K_TOP_ASSISTER, 10));
        rules.add(rule(ScoringService.K_FINAL_MATCHUP_MATCH, 15));
        rules.add(rule(ScoringService.K_SEMIFINALIST_CORRECT, 4));
        rules.add(rule(ScoringService.K_MATCH_PENALTY_WINNER, 6));
        rules.add(rule(ScoringService.K_MATCH_PENALTY_REACHED, 2));
        rules.add(rule(ScoringService.K_JOKER_MULTIPLIER, 2));
        return rules;
    }

    private static ScoringRule rule(String key, int points) {
        return new ScoringRule(new app.sabios.core.prediction.domain.command.UpsertScoringRule(
            java.util.UUID.randomUUID().toString(), key, points
        ));
    }

    // --- match_exact ---------------------------------------------------------

    @Test
    void match_exact_exactScore_awards_5() {
        Prediction p = matchExactPrediction("m1", 2, 1, false);
        int points = scoringService.scoreMatchExact(p, new MatchSnapshot("m1", 2, 1));
        assertThat(points).isEqualTo(5);
    }

    @Test
    void match_exact_winnerOnly_awards_2() {
        // Predicted home win 2-0; actual home win 3-1.
        Prediction p = matchExactPrediction("m1", 2, 0, false);
        int points = scoringService.scoreMatchExact(p, new MatchSnapshot("m1", 3, 1));
        assertThat(points).isEqualTo(2);
    }

    @Test
    void match_exact_drawOnly_awards_2() {
        // Predicted 1-1, actual 2-2.
        Prediction p = matchExactPrediction("m1", 1, 1, false);
        int points = scoringService.scoreMatchExact(p, new MatchSnapshot("m1", 2, 2));
        assertThat(points).isEqualTo(2);
    }

    @Test
    void match_exact_wrongOutcome_awards_0() {
        // Predicted home win 2-0, actual away win 0-1.
        Prediction p = matchExactPrediction("m1", 2, 0, false);
        int points = scoringService.scoreMatchExact(p, new MatchSnapshot("m1", 0, 1));
        assertThat(points).isEqualTo(0);
    }

    @Test
    void match_exact_drawPredicted_actualWin_awards_0() {
        // Predicted draw 1-1, actual home win 2-0.
        Prediction p = matchExactPrediction("m1", 1, 1, false);
        int points = scoringService.scoreMatchExact(p, new MatchSnapshot("m1", 2, 0));
        assertThat(points).isEqualTo(0);
    }

    @Test
    void match_exact_winPredicted_actualDraw_awards_0() {
        // Predicted home win 2-0, actual draw 1-1.
        Prediction p = matchExactPrediction("m1", 2, 0, false);
        int points = scoringService.scoreMatchExact(p, new MatchSnapshot("m1", 1, 1));
        assertThat(points).isEqualTo(0);
    }

    @Test
    void match_exact_joker_doubles_points() {
        // Predicted 2-1 (exact match) with joker → 10.
        Prediction p = matchExactPrediction("m1", 2, 1, true);
        int points = scoringService.scoreMatchExact(p, new MatchSnapshot("m1", 2, 1));
        assertThat(points).isEqualTo(10);
    }

    @Test
    void match_exact_joker_on_zero_score_stays_zero() {
        Prediction p = matchExactPrediction("m1", 2, 0, true);
        int points = scoringService.scoreMatchExact(p, new MatchSnapshot("m1", 0, 1));
        assertThat(points).isZero();
    }

    @Test
    void match_exact_joker_multiplier_zero_disables_doubling() {
        // Host disabled the joker by setting joker_multiplier=0; an exact prediction
        // must still award its base 5 points, NOT fall back to ×2 (=10).
        List<ScoringRule> rules = new ArrayList<>(defaultRules());
        rules.removeIf(r -> r.ruleKey().equals(ScoringService.K_JOKER_MULTIPLIER));
        rules.add(rule(ScoringService.K_JOKER_MULTIPLIER, 0));
        ScoringService disabledJoker =
            new ScoringService(new InMemoryRules(rules), new NoOpLeagueRules(), payloads,
                TestStakeMultiplierProvider.absent(), TestPlayerPositionProvider.absent());
        disabledJoker.refresh();

        Prediction p = matchExactPrediction("m1", 2, 1, true);
        int points = disabledJoker.scoreMatchExact(p, new MatchSnapshot("m1", 2, 1));
        assertThat(points).isEqualTo(5);
    }

    // --- group_winner --------------------------------------------------------

    @Test
    void group_winner_both_correct_awards_10() {
        Prediction p = groupWinnerPrediction("A", "esp", "bra", false);
        int points = scoringService.scoreGroupWinner(p, "esp", "bra");
        assertThat(points).isEqualTo(10); // 4 + 3 + 3
    }

    @Test
    void group_winner_only_first_correct_awards_4() {
        Prediction p = groupWinnerPrediction("A", "esp", "ger", false);
        int points = scoringService.scoreGroupWinner(p, "esp", "bra");
        assertThat(points).isEqualTo(4);
    }

    @Test
    void group_winner_only_second_correct_awards_3() {
        Prediction p = groupWinnerPrediction("A", "ger", "bra", false);
        int points = scoringService.scoreGroupWinner(p, "esp", "bra");
        assertThat(points).isEqualTo(3);
    }

    @Test
    void group_winner_neither_correct_awards_0() {
        Prediction p = groupWinnerPrediction("A", "ger", "fra", false);
        int points = scoringService.scoreGroupWinner(p, "esp", "bra");
        assertThat(points).isZero();
    }

    @Test
    void group_winner_joker_doubles_points() {
        Prediction p = groupWinnerPrediction("A", "esp", "bra", true);
        int points = scoringService.scoreGroupWinner(p, "esp", "bra");
        assertThat(points).isEqualTo(20);
    }

    // --- group_third ---------------------------------------------------------

    @Test
    void group_third_correct_awards_default_2() {
        Prediction p = groupThirdPrediction("A", "esp", false);
        int points = scoringService.scoreGroupThird(p, "esp");
        assertThat(points).isEqualTo(2);
    }

    @Test
    void group_third_miss_awards_0() {
        Prediction p = groupThirdPrediction("A", "esp", false);
        int points = scoringService.scoreGroupThird(p, "bra");
        assertThat(points).isZero();
    }

    @Test
    void group_third_joker_doubles_to_4() {
        Prediction p = groupThirdPrediction("A", "esp", true);
        int points = scoringService.scoreGroupThird(p, "esp");
        assertThat(points).isEqualTo(4);
    }

    // --- tournament_winner ---------------------------------------------------

    @Test
    void tournament_winner_match_awards_25() {
        Prediction p = tournamentWinnerPrediction("esp", false);
        int points = scoringService.scoreTournamentWinner(p, "esp");
        assertThat(points).isEqualTo(25);
    }

    @Test
    void tournament_winner_miss_awards_0() {
        Prediction p = tournamentWinnerPrediction("esp", false);
        int points = scoringService.scoreTournamentWinner(p, "bra");
        assertThat(points).isZero();
    }

    @Test
    void tournament_winner_joker_doubles_to_50() {
        Prediction p = tournamentWinnerPrediction("esp", true);
        int points = scoringService.scoreTournamentWinner(p, "esp");
        assertThat(points).isEqualTo(50);
    }

    // --- top_scorer ----------------------------------------------------------

    @Test
    void top_scorer_match_awards_15() {
        Prediction p = topScorerPrediction("player1", false);
        int points = scoringService.scoreTopScorer(p, "player1");
        assertThat(points).isEqualTo(15);
    }

    @Test
    void top_scorer_miss_awards_0() {
        Prediction p = topScorerPrediction("player1", false);
        int points = scoringService.scoreTopScorer(p, "player2");
        assertThat(points).isZero();
    }

    @Test
    void top_scorer_joker_doubles_to_30() {
        Prediction p = topScorerPrediction("player1", true);
        int points = scoringService.scoreTopScorer(p, "player1");
        assertThat(points).isEqualTo(30);
    }

    // --- match_penalty_winner (knockout draw → shootout) ----------------------

    @Test
    void penalty_wentToPenalties_correctWinner_awards_6() {
        Prediction p = penaltyWinnerPrediction("m1", "esp", false);
        int points = scoringService.scoreMatchPenaltyWinner(p, "penalty_shootout", "esp");
        assertThat(points).isEqualTo(6);
    }

    @Test
    void penalty_wentToPenalties_wrongWinner_awards_consolation_2() {
        // Tie did reach penalties (a genuine extra prediction) but the wrong team won.
        Prediction p = penaltyWinnerPrediction("m1", "esp", false);
        int points = scoringService.scoreMatchPenaltyWinner(p, "penalty_shootout", "fra");
        assertThat(points).isEqualTo(2);
    }

    @Test
    void penalty_decidedInExtraTime_awards_0() {
        // Predicted penalties but the tie was settled in extra time — no consolation.
        Prediction p = penaltyWinnerPrediction("m1", "esp", false);
        int points = scoringService.scoreMatchPenaltyWinner(p, "extra_time", "esp");
        assertThat(points).isZero();
    }

    @Test
    void penalty_joker_doubles_both_winner_and_consolation() {
        Prediction win = penaltyWinnerPrediction("m1", "esp", true);
        assertThat(scoringService.scoreMatchPenaltyWinner(win, "penalty_shootout", "esp")).isEqualTo(12);

        Prediction reached = penaltyWinnerPrediction("m1", "esp", true);
        assertThat(scoringService.scoreMatchPenaltyWinner(reached, "penalty_shootout", "fra")).isEqualTo(4);
    }

    // --- awards: mvp / golden_glove / top_assister ---------------------------

    @Test
    void mvp_hit_awards_15_miss_awards_0() {
        assertThat(scoringService.scoreMvp(playerPickPrediction(app.sabios.core.prediction.domain.model.PredictionType.MVP, "messi", false), "messi")).isEqualTo(15);
        assertThat(scoringService.scoreMvp(playerPickPrediction(app.sabios.core.prediction.domain.model.PredictionType.MVP, "messi", false), "mbappe")).isZero();
    }

    @Test
    void goldenGlove_hit_awards_12() {
        assertThat(scoringService.scoreGoldenGlove(playerPickPrediction(app.sabios.core.prediction.domain.model.PredictionType.GOLDEN_GLOVE, "martinez", false), "martinez")).isEqualTo(12);
    }

    @Test
    void topAssister_hit_awards_10_joker_doubles() {
        assertThat(scoringService.scoreTopAssister(playerPickPrediction(app.sabios.core.prediction.domain.model.PredictionType.TOP_ASSISTER, "debruyne", false), "debruyne")).isEqualTo(10);
        assertThat(scoringService.scoreTopAssister(playerPickPrediction(app.sabios.core.prediction.domain.model.PredictionType.TOP_ASSISTER, "debruyne", true), "debruyne")).isEqualTo(20);
    }

    // --- finalists (order-independent, both must match) ----------------------

    @Test
    void finalMatchup_bothCorrect_anyOrder_awards_15() {
        Prediction p = finalMatchupPrediction("arg", "fra", false);
        assertThat(scoringService.scoreFinalMatchup(p, java.util.Set.of("fra", "arg"))).isEqualTo(15);
    }

    @Test
    void finalMatchup_onlyOneCorrect_awards_0() {
        Prediction p = finalMatchupPrediction("arg", "bra", false);
        assertThat(scoringService.scoreFinalMatchup(p, java.util.Set.of("fra", "arg"))).isZero();
    }

    // --- semifinalists (partial credit, the "2 of 4" case) -------------------

    @Test
    void semifinalists_twoOfFourCorrect_awards_8() {
        // Picked arg, fra, bra, esp; actual semis: arg, fra, mar, ned → 2 hits × 4 = 8.
        Prediction p = semifinalistsPrediction(List.of("arg", "fra", "bra", "esp"), false);
        int points = scoringService.scoreSemifinalists(p, java.util.Set.of("arg", "fra", "mar", "ned"));
        assertThat(points).isEqualTo(8);
    }

    @Test
    void semifinalists_allFourCorrect_capsAt_16() {
        Prediction p = semifinalistsPrediction(List.of("arg", "fra", "mar", "ned"), false);
        int points = scoringService.scoreSemifinalists(p, java.util.Set.of("arg", "fra", "mar", "ned"));
        assertThat(points).isEqualTo(16);
    }

    // --- helpers --------------------------------------------------------------

    private Prediction playerPickPrediction(String type, String playerId, boolean joker) {
        String json = payloads.serialize(new TopScorerPayload(playerId));
        return new Prediction(new PlacePrediction(
            "p-" + type + "-" + playerId + "-" + joker, "user1", "league1",
            type, null, json, joker
        ));
    }

    private Prediction finalMatchupPrediction(String teamAId, String teamBId, boolean joker) {
        String json = payloads.serialize(
            new app.sabios.core.prediction.domain.payload.FinalMatchupPayload(teamAId, teamBId));
        return new Prediction(new PlacePrediction(
            "p-fm-" + teamAId + "-" + teamBId + "-" + joker, "user1", "league1",
            app.sabios.core.prediction.domain.model.PredictionType.FINAL_MATCHUP,
            null, json, joker
        ));
    }

    private Prediction semifinalistsPrediction(List<String> teamIds, boolean joker) {
        String json = payloads.serialize(
            new app.sabios.core.prediction.domain.payload.SemifinalistsPayload(teamIds));
        return new Prediction(new PlacePrediction(
            "p-sf-" + String.join("_", teamIds) + "-" + joker, "user1", "league1",
            app.sabios.core.prediction.domain.model.PredictionType.SEMIFINALISTS,
            null, json, joker
        ));
    }

    private Prediction penaltyWinnerPrediction(String matchId, String teamId, boolean joker) {
        String json = payloads.serialize(
            new app.sabios.core.prediction.domain.payload.MatchPenaltyWinnerPayload(matchId, teamId));
        return new Prediction(new PlacePrediction(
            "p-pen-" + matchId + "-" + teamId + "-" + joker, "user1", "league1",
            app.sabios.core.prediction.domain.model.PredictionType.MATCH_PENALTY_WINNER,
            matchId, json, joker
        ));
    }

    private Prediction matchExactPrediction(String matchId, int home, int away, boolean joker) {
        String json = payloads.serialize(new MatchExactPayload(matchId, home, away));
        return new Prediction(new PlacePrediction(
            "p-" + matchId + "-" + home + "-" + away + "-" + joker,
            "user1", "league1",
            app.sabios.core.prediction.domain.model.PredictionType.MATCH_EXACT,
            matchId, json, joker
        ));
    }

    private Prediction groupWinnerPrediction(String group, String first, String second, boolean joker) {
        String json = payloads.serialize(new GroupWinnerPayload(group, first, second));
        return new Prediction(new PlacePrediction(
            "p-grp-" + group + "-" + first + "-" + second + "-" + joker,
            "user1", "league1",
            app.sabios.core.prediction.domain.model.PredictionType.GROUP_WINNER,
            group, json, joker
        ));
    }

    private Prediction groupThirdPrediction(String group, String teamId, boolean joker) {
        String json = payloads.serialize(new GroupThirdPayload(group, teamId));
        return new Prediction(new PlacePrediction(
            "p-gt-" + group + "-" + teamId + "-" + joker, "user1", "league1",
            app.sabios.core.prediction.domain.model.PredictionType.GROUP_THIRD,
            group, json, joker
        ));
    }

    private Prediction tournamentWinnerPrediction(String teamId, boolean joker) {
        String json = payloads.serialize(new TournamentWinnerPayload(teamId));
        return new Prediction(new PlacePrediction(
            "p-tw-" + teamId + "-" + joker, "user1", "league1",
            app.sabios.core.prediction.domain.model.PredictionType.TOURNAMENT_WINNER,
            null, json, joker
        ));
    }

    private Prediction topScorerPrediction(String playerId, boolean joker) {
        String json = payloads.serialize(new TopScorerPayload(playerId));
        return new Prediction(new PlacePrediction(
            "p-ts-" + playerId + "-" + joker, "user1", "league1",
            app.sabios.core.prediction.domain.model.PredictionType.TOP_SCORER,
            null, json, joker
        ));
    }

    /**
     * Simple in-memory {@link ScoringRuleRepository} for unit tests.
     */
    static final class InMemoryRules implements ScoringRuleRepository {
        private final List<ScoringRule> rules;

        InMemoryRules(List<ScoringRule> rules) { this.rules = rules; }

        @Override
        public ScoringRule save(ScoringRule rule) { rules.add(rule); return rule; }

        @Override
        public Optional<ScoringRule> findByKey(String ruleKey) {
            return rules.stream().filter(r -> r.ruleKey().equals(ruleKey)).findFirst();
        }

        @Override
        public List<ScoringRule> all() { return new ArrayList<>(rules); }
    }

    /**
     * No-op {@link app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository}
     * — tests don't exercise per-league overrides, so every lookup returns empty
     * and the service falls back to the global defaults.
     */
    static final class NoOpLeagueRules
        implements app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository {

        @Override
        public app.sabios.core.prediction.domain.model.LeagueScoringRule save(
            app.sabios.core.prediction.domain.model.LeagueScoringRule rule) {
            return rule;
        }

        @Override
        public Optional<app.sabios.core.prediction.domain.model.LeagueScoringRule>
            findByLeagueAndKey(String leagueId, String ruleKey) {
            return Optional.empty();
        }

        @Override
        public List<app.sabios.core.prediction.domain.model.LeagueScoringRule>
            findByLeague(String leagueId) {
            return List.of();
        }
    }
}
