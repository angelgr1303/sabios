package app.sabios.core.prediction.scoring;

import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpsertScoringRule;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.core.prediction.domain.payload.MatchScorerPayload;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for the position-weighted {@code match_scorer} scoring path
 * ({@link ScoringService#scoreMatchScorer}).
 *
 * <p>Verifies: GK > DEF > MID > FWD per-goal weighting, per-goal multiplicity
 * (brace = ×2), unknown/absent position falls back to MID, the joker still
 * composes on top of the position base, and a miss scores 0.
 */
class MatchScorerScoringTest {

    private static final String PLAYER = "p-keeper";
    private static final String LEAGUE = "L1";

    private final PredictionPayloads payloads = new PredictionPayloads(new ObjectMapper());

    private ScoringService service(ObjectProvider<app.sabios.core.prediction.application.scoring.PlayerPositionPort> positions) {
        List<ScoringRule> rules = new ArrayList<>();
        rules.add(rule(ScoringService.K_MATCH_SCORER_CORRECT, 3));
        rules.add(rule(ScoringService.K_MATCH_SCORER_GK, 10));
        rules.add(rule(ScoringService.K_MATCH_SCORER_DEF, 7));
        rules.add(rule(ScoringService.K_MATCH_SCORER_MID, 5));
        rules.add(rule(ScoringService.K_MATCH_SCORER_FWD, 3));
        rules.add(rule(ScoringService.K_JOKER_MULTIPLIER, 2));
        ScoringService s = new ScoringService(
            new ScoringServiceTest.InMemoryRules(rules), new ScoringServiceTest.NoOpLeagueRules(),
            payloads, TestStakeMultiplierProvider.absent(), positions
        );
        s.refresh();
        return s;
    }

    private static ScoringRule rule(String key, int points) {
        return new ScoringRule(new UpsertScoringRule(java.util.UUID.randomUUID().toString(), key, points));
    }

    private Prediction scorerPrediction(boolean joker) {
        String json = payloads.serialize(new MatchScorerPayload("m1", PLAYER));
        return new Prediction(new PlacePrediction(
            "p-scorer-" + joker, "u1", LEAGUE, PredictionType.MATCH_SCORER, "m1", json, joker
        ));
    }

    @Test
    void goalkeeper_scorer_awards_10_per_goal() {
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of(PLAYER, "Goalkeeper")));
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(10);
    }

    @Test
    void defender_scorer_awards_7() {
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of(PLAYER, "Centre-Back")));
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(7);
    }

    @Test
    void midfielder_scorer_awards_5() {
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of(PLAYER, "Central Midfield")));
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(5);
    }

    @Test
    void forward_scorer_awards_3() {
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of(PLAYER, "Centre-Forward")));
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(3);
    }

    @Test
    void brace_pays_double_the_position_value() {
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of(PLAYER, "Goalkeeper")));
        // Player listed twice → scored a brace.
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER, PLAYER));
        assertThat(points).isEqualTo(20);
    }

    @Test
    void joker_composes_on_top_of_position_base() {
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of(PLAYER, "Defence")));
        int points = s.scoreMatchScorer(scorerPrediction(true), List.of(PLAYER));
        assertThat(points).isEqualTo(14); // 7 × joker(2)
    }

    @Test
    void unknown_position_falls_back_to_MID() {
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of(PLAYER, "Sweeper-Libero")));
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(5); // MID bucket
    }

    @Test
    void missing_player_position_falls_back_to_MID() {
        // Port returns null (player not found) → MID bucket, never 0.
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of()));
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(5);
    }

    @Test
    void absent_position_port_falls_back_to_MID() {
        ScoringService s = service(TestPlayerPositionProvider.absent());
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(5);
    }

    @Test
    void throwing_position_port_fails_closed_to_MID() {
        ScoringService s = service(TestPlayerPositionProvider.of(id -> {
            throw new IllegalStateException("boom");
        }));
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(5);
    }

    @Test
    void player_did_not_score_awards_0() {
        ScoringService s = service(TestPlayerPositionProvider.of(Map.of(PLAYER, "Goalkeeper")));
        int points = s.scoreMatchScorer(scorerPrediction(false), List.of("someone-else"));
        assertThat(points).isZero();
    }
}
