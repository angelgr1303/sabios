package app.sabios.core.prediction.command;

import app.sabios.core.prediction.application.command.ScorePredictionsForMatchHandler;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.scoring.MatchSnapshot;
import app.sabios.core.prediction.application.scoring.MatchSnapshotProvider;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.ScorePredictionsForMatch;
import app.sabios.core.prediction.domain.event.PredictionScored;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.shared.ddd.DomainEvent;
import app.sabios.shared.ddd.DomainEventPublisher;
import app.sabios.shared.ddd.SpringEvent;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.lang.reflect.Field;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Tests that {@link ScorePredictionsForMatchHandler} writes points to all
 * affected predictions and emits {@link PredictionScored} events.
 *
 * <p>Uses an event-capturing {@link ApplicationEventPublisher} to assert
 * that the aggregate emitted the right events.
 */
class ScorePredictionsForMatchHandlerTest {

    private final PredictionPayloads payloads = new PredictionPayloads(new ObjectMapper());
    private final Clock fixedClock = Clock.fixed(Instant.parse("2026-05-21T15:00:00Z"), ZoneOffset.UTC);

    private final List<DomainEvent<?>> captured = new ArrayList<>();
    private ApplicationEventPublisher originalPublisher;

    @BeforeEach
    void installCapturingPublisher() throws Exception {
        originalPublisher = readSpringPublisher();
        writeSpringPublisher(event -> {
            if (event instanceof SpringEvent<?> wrapped) {
                captured.add(wrapped.getDomainEvent());
            }
        });
    }

    @AfterEach
    void restorePublisher() throws Exception {
        writeSpringPublisher(originalPublisher);
        DomainEventPublisher.unbind();
    }

    @Test
    void scores_match_exact_predictions_and_publishes_events() {
        // Rules
        InMemoryScoringRules rules = new InMemoryScoringRules();
        rules.put(ScoringService.K_MATCH_EXACT_SCORE, 5);
        rules.put(ScoringService.K_MATCH_WINNER_ONLY, 2);
        rules.put(ScoringService.K_MATCH_DRAW_ONLY, 2);
        rules.put(ScoringService.K_JOKER_MULTIPLIER, 2);

        ScoringService scoringService = new ScoringService(rules, new NoOpLeagueRules(), payloads,
            app.sabios.core.prediction.scoring.TestStakeMultiplierProvider.absent(),
            app.sabios.core.prediction.scoring.TestPlayerPositionProvider.absent());
        PlacePredictionHandlerTest.InMemoryRepo repo = new PlacePredictionHandlerTest.InMemoryRepo();

        // Two users predict match m1 — one exact, one wrong outcome.
        Prediction exactPick = new Prediction(matchExactCmd("p1", "u1", "L1", "m1", 2, 1, false));
        Prediction wrongPick = new Prediction(matchExactCmd("p2", "u2", "L1", "m1", 0, 3, false));
        repo.predictions.add(exactPick);
        repo.predictions.add(wrongPick);
        // Clear any events emitted during construction.
        captured.clear();

        MatchSnapshotProvider provider = id -> new MatchSnapshot(id, 2, 1);
        ScorePredictionsForMatchHandler handler =
            new ScorePredictionsForMatchHandler(repo, scoringService, provider,
                FakeMatchdayCompletion.incomplete(), fixedClock);

        DomainEventPublisher.bind();
        try {
            handler.handle(new ScorePredictionsForMatch("m1"));
            DomainEventPublisher.flush();
        } finally {
            DomainEventPublisher.unbind();
        }

        assertThat(exactPick.pointsAwarded()).isEqualTo(5);
        assertThat(exactPick.isScored()).isTrue();
        assertThat(wrongPick.pointsAwarded()).isEqualTo(0);
        assertThat(wrongPick.isScored()).isTrue();

        List<PredictionScored> scoredEvents = captured.stream()
            .filter(e -> e instanceof PredictionScored)
            .map(e -> (PredictionScored) e)
            .toList();
        assertThat(scoredEvents).hasSize(2);
        assertThat(scoredEvents.stream().filter(e -> e.predictionId().equals("p1")).findFirst())
            .hasValueSatisfying(e -> assertThat(e.pointsAwarded()).isEqualTo(5));
        assertThat(scoredEvents.stream().filter(e -> e.predictionId().equals("p2")).findFirst())
            .hasValueSatisfying(e -> assertThat(e.pointsAwarded()).isZero());
    }

    @Test
    void markScored_is_idempotent_no_event_on_replay() {
        InMemoryScoringRules rules = new InMemoryScoringRules();
        rules.put(ScoringService.K_MATCH_EXACT_SCORE, 5);
        rules.put(ScoringService.K_JOKER_MULTIPLIER, 2);

        ScoringService scoringService = new ScoringService(rules, new NoOpLeagueRules(), payloads,
            app.sabios.core.prediction.scoring.TestStakeMultiplierProvider.absent(),
            app.sabios.core.prediction.scoring.TestPlayerPositionProvider.absent());
        PlacePredictionHandlerTest.InMemoryRepo repo = new PlacePredictionHandlerTest.InMemoryRepo();
        Prediction pick = new Prediction(matchExactCmd("p1", "u1", "L1", "m1", 2, 1, false));
        repo.predictions.add(pick);
        captured.clear();

        MatchSnapshotProvider provider = id -> new MatchSnapshot(id, 2, 1);
        ScorePredictionsForMatchHandler handler =
            new ScorePredictionsForMatchHandler(repo, scoringService, provider,
                FakeMatchdayCompletion.incomplete(), fixedClock);

        DomainEventPublisher.bind();
        try {
            handler.handle(new ScorePredictionsForMatch("m1"));
            handler.handle(new ScorePredictionsForMatch("m1"));
            DomainEventPublisher.flush();
        } finally {
            DomainEventPublisher.unbind();
        }

        long scoredEvents = captured.stream().filter(e -> e instanceof PredictionScored).count();
        // The first run emits one PredictionScored. The second is a no-op because
        // the same value re-applied is silently ignored by Prediction#markScored.
        assertThat(scoredEvents).isEqualTo(1L);
        assertThat(pick.pointsAwarded()).isEqualTo(5);
    }

    private PlacePrediction matchExactCmd(
        String id, String userId, String leagueId, String matchId, int home, int away, boolean joker
    ) {
        String json = payloads.serialize(new MatchExactPayload(matchId, home, away));
        return new PlacePrediction(id, userId, leagueId, PredictionType.MATCH_EXACT, matchId, json, joker);
    }

    // --- DomainEventPublisher static-field hack -------------------------------

    private static ApplicationEventPublisher readSpringPublisher() throws Exception {
        Field f = DomainEventPublisher.class.getDeclaredField("springPublisher");
        f.setAccessible(true);
        return (ApplicationEventPublisher) f.get(null);
    }

    private static void writeSpringPublisher(ApplicationEventPublisher publisher) throws Exception {
        Field f = DomainEventPublisher.class.getDeclaredField("springPublisher");
        f.setAccessible(true);
        f.set(null, publisher);
    }

    // --- InMemoryScoringRules -------------------------------------------------

    static final class InMemoryScoringRules implements ScoringRuleRepository {
        private final List<ScoringRule> rules = new ArrayList<>();

        void put(String key, int points) {
            rules.add(new ScoringRule(new app.sabios.core.prediction.domain.command.UpsertScoringRule(
                java.util.UUID.randomUUID().toString(), key, points
            )));
        }

        @Override public ScoringRule save(ScoringRule rule) { rules.add(rule); return rule; }
        @Override public Optional<ScoringRule> findByKey(String key) {
            return rules.stream().filter(r -> r.ruleKey().equals(key)).findFirst();
        }
        @Override public List<ScoringRule> all() { return new ArrayList<>(rules); }
    }

    static final class NoOpLeagueRules
        implements app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository {

        @Override
        public app.sabios.core.prediction.domain.model.LeagueScoringRule save(
            app.sabios.core.prediction.domain.model.LeagueScoringRule rule) { return rule; }

        @Override
        public Optional<app.sabios.core.prediction.domain.model.LeagueScoringRule>
            findByLeagueAndKey(String leagueId, String ruleKey) { return Optional.empty(); }

        @Override
        public List<app.sabios.core.prediction.domain.model.LeagueScoringRule>
            findByLeague(String leagueId) { return List.of(); }
    }
}
