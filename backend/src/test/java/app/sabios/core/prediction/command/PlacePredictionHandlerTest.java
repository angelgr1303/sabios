package app.sabios.core.prediction.command;

import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.LeagueReopenState;
import app.sabios.core.prediction.application.MonthStartGate;
import app.sabios.core.prediction.application.PredictionStartGate;
import app.sabios.core.prediction.application.command.PlacePredictionHandler;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionLockedException;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Behavioural tests for {@link PlacePredictionHandler}.
 *
 * <p>Backed by a fake repository (no Spring, no H2) — keeps the suite fast
 * and focused on the upsert + lock semantics.
 */
public class PlacePredictionHandlerTest {

    private final PredictionPayloads payloads = new PredictionPayloads(new ObjectMapper());
    private final Clock fixedClock = Clock.fixed(Instant.parse("2026-05-21T12:00:00Z"), ZoneOffset.UTC);

    @Test
    void creates_new_prediction_when_slot_is_empty() {
        InMemoryRepo repo = new InMemoryRepo();
        PlacePredictionHandler handler = newHandler(repo);

        PlacePrediction cmd = placeMatchExact("p1", "u1", "L1", "m1", 2, 1, false);
        handler.handle(cmd);

        assertThat(repo.predictions).hasSize(1);
        Prediction saved = repo.predictions.get(0);
        assertThat(saved.id()).isEqualTo("p1");
        assertThat(saved.isJoker()).isFalse();
        assertThat(saved.type().isMatchExact()).isTrue();
    }

    @Test
    void updates_existing_prediction_in_same_slot() {
        InMemoryRepo repo = new InMemoryRepo();
        PlacePredictionHandler handler = newHandler(repo);

        handler.handle(placeMatchExact("p1", "u1", "L1", "m1", 2, 1, false));
        // Second place for same slot — different score, joker on.
        handler.handle(placeMatchExact("p-different-id", "u1", "L1", "m1", 3, 0, true));

        assertThat(repo.predictions).hasSize(1);
        Prediction saved = repo.predictions.get(0);
        assertThat(saved.id()).isEqualTo("p1"); // original id preserved
        assertThat(saved.isJoker()).isTrue();
        assertThat(saved.payloadJson()).contains("\"homeGoals\":3");
        assertThat(saved.payloadJson()).contains("\"awayGoals\":0");
    }

    @Test
    void throws_PredictionLockedException_after_lock() {
        InMemoryRepo repo = new InMemoryRepo();
        PlacePredictionHandler handler = newHandler(repo);

        handler.handle(placeMatchExact("p1", "u1", "L1", "m1", 2, 1, false));
        repo.predictions.get(0).lock(fixedClock);

        assertThatThrownBy(() ->
            handler.handle(placeMatchExact("p1", "u1", "L1", "m1", 0, 0, false))
        ).isInstanceOf(PredictionLockedException.class);
    }

    @Test
    void different_user_same_match_creates_separate_predictions() {
        InMemoryRepo repo = new InMemoryRepo();
        PlacePredictionHandler handler = newHandler(repo);

        handler.handle(placeMatchExact("p1", "u1", "L1", "m1", 2, 1, false));
        handler.handle(placeMatchExact("p2", "u2", "L1", "m1", 0, 0, false));

        assertThat(repo.predictions).hasSize(2);
    }

    /**
     * Builds a handler for a default World Cup league: per-match locking, full
     * type set. Cross-context collaborators are mocked — the match repo returns
     * empty so no kickoff/matchday lock interferes with the pure upsert/lock
     * tests below.
     */
    private PlacePredictionHandler newHandler(InMemoryRepo repo) {
        LeagueCompetition competition = Mockito.mock(LeagueCompetition.class);
        Mockito.when(competition.competitionCode(Mockito.anyString())).thenReturn("WC");
        Mockito.when(competition.format(Mockito.anyString())).thenReturn("wc_groups_ko");
        Mockito.when(competition.locksPerMatchday(Mockito.anyString())).thenReturn(false);
        return new PlacePredictionHandler(
            repo,
            Mockito.mock(MatchRepository.class),
            Mockito.mock(PredictionStartGate.class),
            Mockito.mock(LeagueReopenState.class),
            competition,
            Mockito.mock(app.sabios.core.prediction.application.LeagueSeasonFinished.class),
            Mockito.mock(MonthStartGate.class),
            payloads
        );
    }

    private PlacePrediction placeMatchExact(
        String id, String userId, String leagueId, String matchId, int home, int away, boolean joker
    ) {
        String json = payloads.serialize(new MatchExactPayload(matchId, home, away));
        return new PlacePrediction(id, userId, leagueId, PredictionType.MATCH_EXACT, matchId, json, joker);
    }

    /**
     * Minimal in-memory {@link PredictionRepository} for unit tests.
     */
    public static final class InMemoryRepo implements PredictionRepository {

        final java.util.List<Prediction> predictions = new java.util.ArrayList<>();

        @Override public Prediction save(Prediction p) {
            if (!predictions.contains(p)) predictions.add(p);
            return p;
        }

        @Override public void remove(Prediction p) {
            predictions.remove(p);
        }

        @Override public Prediction find(String id) {
            return findBy(id).orElseThrow(() -> new RuntimeException("Not found: " + id));
        }

        @Override public java.util.Optional<Prediction> findBy(String id) {
            return predictions.stream().filter(p -> p.id().equals(id)).findFirst();
        }

        @Override
        public java.util.Optional<Prediction> findByUserLeagueTypeTarget(
            String userId, String leagueId, String type, String targetId
        ) {
            return predictions.stream()
                .filter(p -> p.userId().equals(userId))
                .filter(p -> p.leagueId().equals(leagueId))
                .filter(p -> p.type().value().equals(type))
                .filter(p -> java.util.Objects.equals(p.targetId(), targetId))
                .findFirst();
        }

        @Override public java.util.List<Prediction> findByUserAndLeague(String userId, String leagueId) {
            return predictions.stream()
                .filter(p -> p.userId().equals(userId) && p.leagueId().equals(leagueId))
                .toList();
        }

        @Override public java.util.List<Prediction> findByLeagueAndType(String leagueId, String type) {
            return predictions.stream()
                .filter(p -> p.leagueId().equals(leagueId) && p.type().value().equals(type))
                .toList();
        }

        @Override public java.util.List<Prediction> findByLeagueAndTypes(String leagueId, java.util.Collection<String> types) {
            return predictions.stream()
                .filter(p -> p.leagueId().equals(leagueId) && types.contains(p.type().value()))
                .toList();
        }

        @Override public java.util.List<Prediction> findByLeagueAndUserAndType(String leagueId, String userId, String type) {
            return predictions.stream()
                .filter(p -> p.leagueId().equals(leagueId)
                    && p.userId().equals(userId) && p.type().value().equals(type))
                .toList();
        }

        @Override public java.util.List<Prediction> findByType(String type) {
            return predictions.stream().filter(p -> p.type().value().equals(type)).toList();
        }

        @Override
        public java.util.List<Prediction> findByLeaguesAndTypeAndTarget(
            java.util.Collection<String> leagueIds, String type, String targetId
        ) {
            return predictions.stream()
                .filter(p -> leagueIds.contains(p.leagueId()))
                .filter(p -> p.type().value().equals(type))
                .filter(p -> java.util.Objects.equals(p.targetId(), targetId))
                .toList();
        }

        @Override
        public java.util.List<String> findUserIdsWhoPredictedInLeagueForTargets(
            String leagueId, java.util.Collection<String> matchIds
        ) {
            return predictions.stream()
                .filter(p -> p.leagueId().equals(leagueId))
                .filter(p -> matchIds.contains(p.targetId()))
                .map(Prediction::userId)
                .distinct()
                .toList();
        }

        @Override
        public java.util.List<Object[]> matchdayPointsByUser(
            String leagueId, java.util.Collection<String> matchIds
        ) {
            java.util.Map<String, Long> byUser = new java.util.LinkedHashMap<>();
            predictions.stream()
                .filter(p -> p.leagueId().equals(leagueId))
                .filter(p -> matchIds.contains(p.targetId()))
                .forEach(p -> byUser.merge(p.userId(), (long) p.pointsAwarded(), Long::sum));
            return byUser.entrySet().stream()
                .sorted(java.util.Comparator
                    .comparingLong((java.util.Map.Entry<String, Long> e) -> e.getValue()).reversed()
                    .thenComparing(java.util.Map.Entry::getKey))
                .map(e -> new Object[] { e.getKey(), e.getValue() })
                .toList();
        }

        @Override public java.util.List<Prediction> findByMatchIdAcrossLeagues(String matchId) {
            return predictions.stream()
                .filter(p -> matchId.equals(p.targetId()))
                .filter(p -> p.type().isMatchExact() || p.type().isMatchMvp())
                .toList();
        }

        @Override public java.util.List<Prediction> findByLeague(String leagueId) {
            return predictions.stream().filter(p -> p.leagueId().equals(leagueId)).toList();
        }

        @Override
        public java.util.List<app.sabios.core.prediction.application.query.LeaderboardEntry> leaderboard(String leagueId) {
            return java.util.List.of();
        }

        @Override
        public java.util.List<app.sabios.core.prediction.application.query.MatchPredictionView>
            findMatchExactByLeagueAndMatch(String leagueId, String matchId) {
            return java.util.List.of();
        }

        @Override
        public java.util.List<Prediction> findMatchLevelPlatinumByLeagueAndMatch(String leagueId, String matchId) {
            return java.util.List.of();
        }

        @Override public long count() { return predictions.size(); }
        @Override public long countByUser(String userId) {
            return predictions.stream().filter(p -> p.userId().equals(userId)).count();
        }
    }
}
