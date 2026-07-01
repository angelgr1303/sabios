package app.sabios.core.prediction.scoring;

import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpsertScoringRule;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.payload.MatchAssisterPayload;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for the flat {@code match_assister} scoring path
 * ({@link ScoringService#scoreMatchAssister}).
 *
 * <p>Exact sibling of {@code match_scorer}, but assists are NOT position-weighted:
 * every assist is worth the flat {@link ScoringService#K_MATCH_ASSISTER_CORRECT}
 * (default 4). Verifies: flat per-assist points, per-assist multiplicity (two
 * assists = ×2), the joker composing on top, and a miss scoring 0.
 */
class MatchAssisterScoringTest {

    private static final String PLAYER = "p-playmaker";
    private static final String LEAGUE = "L1";

    private final PredictionPayloads payloads = new PredictionPayloads(new ObjectMapper());

    private ScoringService service() {
        List<ScoringRule> rules = new ArrayList<>();
        rules.add(rule(ScoringService.K_MATCH_ASSISTER_CORRECT, 4));
        rules.add(rule(ScoringService.K_JOKER_MULTIPLIER, 2));
        ScoringService s = new ScoringService(
            new ScoringServiceTest.InMemoryRules(rules), new ScoringServiceTest.NoOpLeagueRules(),
            payloads, TestStakeMultiplierProvider.absent(), TestPlayerPositionProvider.absent()
        );
        s.refresh();
        return s;
    }

    private static ScoringRule rule(String key, int points) {
        return new ScoringRule(new UpsertScoringRule(java.util.UUID.randomUUID().toString(), key, points));
    }

    private Prediction assisterPrediction(boolean joker) {
        String json = payloads.serialize(new MatchAssisterPayload("m1", PLAYER));
        return new Prediction(new PlacePrediction(
            "p-assister-" + joker, "u1", LEAGUE, PredictionType.MATCH_ASSISTER, "m1", json, joker
        ));
    }

    @Test
    void single_assist_awards_the_flat_points() {
        int points = service().scoreMatchAssister(assisterPrediction(false), List.of(PLAYER));
        assertThat(points).isEqualTo(4);
    }

    @Test
    void two_assists_pay_double_the_flat_points() {
        // Player listed twice → provided two assists.
        int points = service().scoreMatchAssister(assisterPrediction(false), List.of(PLAYER, PLAYER));
        assertThat(points).isEqualTo(8);
    }

    @Test
    void joker_composes_on_top_of_the_flat_base() {
        int points = service().scoreMatchAssister(assisterPrediction(true), List.of(PLAYER));
        assertThat(points).isEqualTo(8); // 4 × joker(2)
    }

    @Test
    void player_did_not_assist_awards_0() {
        int points = service().scoreMatchAssister(assisterPrediction(false), List.of("someone-else"));
        assertThat(points).isZero();
    }

    @Test
    void null_assister_list_awards_0() {
        int points = service().scoreMatchAssister(assisterPrediction(false), null);
        assertThat(points).isZero();
    }
}
