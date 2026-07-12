package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncMatches;
import app.sabios.core.ingestion.domain.dto.FootballDataMatch;
import app.sabios.core.ingestion.domain.dto.FootballDataScorer;
import app.sabios.core.ingestion.domain.dto.FootballDataTeam;
import app.sabios.core.ingestion.domain.dto.FootballDataTournament;
import app.sabios.core.tournament.domain.event.match.MatchFinished;
import app.sabios.core.tournament.domain.event.match.MatchKickedOff;
import app.sabios.core.tournament.domain.event.match.MatchScheduled;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.match.MatchStage;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.DomainEvent;
import app.sabios.shared.ddd.DomainEventPublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Covers the scheduled → live → finished transition for the ingestion sync.
 *
 * <p>Uses in-memory repository fakes plus the real {@link DomainEventPublisher}
 * thread-local queue so we can assert the exact event sequence each tick
 * emits without depending on Spring context.
 */
class SyncMatchesHandlerTest {

    private FakeProvider provider;
    private InMemoryMatchRepository matches;
    private InMemoryTeamRepository teams;
    private SyncMatchesHandler handler;

    private Team home;
    private Team away;

    @BeforeEach
    void setUp() {
        provider = new FakeProvider();
        matches = new InMemoryMatchRepository();
        teams = new InMemoryTeamRepository();
        handler = new SyncMatchesHandler(provider, matches, teams);

        home = new Team(UUID.randomUUID().toString(), 101, "ESP", "Spain", null, "A", "T1");
        away = new Team(UUID.randomUUID().toString(), 102, "BRA", "Brazil", null, "A", "T1");
        teams.save(home);
        teams.save(away);

        DomainEventPublisher.bind();
    }

    @Test
    void transitions_scheduled_to_live_to_finished_and_emits_events() {
        // 1) First tick: new match arrives as scheduled.
        provider.matches = List.of(new FootballDataMatch(
            5001, LocalDateTime.now().plusHours(2), MatchStatus.SCHEDULED, MatchStage.GROUP,
            "MD1", 101, 102, null, null, "A", null, null, null, null, null));
        handler.handle(new SyncMatches("WC"));

        assertThat(matches.byExternalId).hasSize(1);
        Match saved = matches.byExternalId.get(5001);
        assertThat(saved.status().isScheduled()).isTrue();
        assertTypesEmitted(MatchScheduled.class);

        // 2) Second tick: status flips to live (with a partial score).
        provider.matches = List.of(new FootballDataMatch(
            5001, LocalDateTime.now().plusHours(2), MatchStatus.LIVE, MatchStage.GROUP,
            "MD1", 101, 102, 1, 0, "A", null, null, null, null, null));
        handler.handle(new SyncMatches("WC"));

        Match live = matches.byExternalId.get(5001);
        assertThat(live.status().isLive()).isTrue();
        assertThat(live.homeGoals()).isEqualTo(1);
        assertThat(live.awayGoals()).isEqualTo(0);
        assertTypesEmitted(MatchScheduled.class, MatchKickedOff.class);

        // 3) Third tick: status flips to finished with final score.
        provider.matches = List.of(new FootballDataMatch(
            5001, LocalDateTime.now().plusHours(2), MatchStatus.FINISHED, MatchStage.GROUP,
            "MD1", 101, 102, 2, 1, "A", null, null, null, null, null));
        handler.handle(new SyncMatches("WC"));

        Match finished = matches.byExternalId.get(5001);
        assertThat(finished.status().isFinished()).isTrue();
        assertThat(finished.homeGoals()).isEqualTo(2);
        assertThat(finished.awayGoals()).isEqualTo(1);
        assertTypesEmitted(MatchScheduled.class, MatchKickedOff.class, MatchFinished.class);
    }

    private void assertTypesEmitted(Class<?>... expected) {
        java.util.Deque<DomainEvent<?>> queue = readQueue();
        List<Class<?>> actual = queue.stream().<Class<?>>map(Object::getClass).toList();
        assertThat(actual).containsExactly(expected);
    }

    @SuppressWarnings("unchecked")
    private static java.util.Deque<DomainEvent<?>> readQueue() {
        try {
            Field f = DomainEventPublisher.class.getDeclaredField("QUEUE");
            f.setAccessible(true);
            ThreadLocal<java.util.Deque<DomainEvent<?>>> threadLocal =
                (ThreadLocal<java.util.Deque<DomainEvent<?>>>) f.get(null);
            return threadLocal.get();
        } catch (ReflectiveOperationException e) {
            throw new RuntimeException(e);
        }
    }

    // --- Fakes -----------------------------------------------------------------

    private static class FakeProvider implements FootballDataProvider {
        List<FootballDataMatch> matches = List.of();

        @Override public FootballDataTournament fetchTournament(String code) { return null; }
        @Override public List<FootballDataTeam> fetchTeams(String code) { return List.of(); }
        @Override public List<FootballDataMatch> fetchMatches(String code) { return matches; }
        @Override public List<FootballDataScorer> fetchScorers(String code) { return List.of(); }
    }

    private static class InMemoryMatchRepository implements MatchRepository {
        final Map<String, Match> byId = new HashMap<>();
        final Map<Integer, Match> byExternalId = new HashMap<>();

        @Override
        public Match save(Match match) {
            byId.put(match.id(), match);
            byExternalId.put(match.externalId(), match);
            return match;
        }

        @Override public Match find(String id) { return byId.get(id); }
        @Override public Optional<Match> findBy(String id) { return Optional.ofNullable(byId.get(id)); }

        @Override
        public Optional<Match> findByExternalId(Integer externalId) {
            return Optional.ofNullable(byExternalId.get(externalId));
        }

        @Override public List<Match> findByStatus(MatchStatus status) { return List.of(); }
        @Override public List<Match> findByMatchday(String matchday) { return List.of(); }
        @Override public List<Match> upcoming(int limit) { return List.of(); }
        @Override public List<Match> liveOrScheduledTilNowPlus(Duration window) { return List.of(); }
        @Override public List<Match> findPendingResolution() { return List.of(); }
        @Override public List<Match> findFinished() { return List.of(); }
        @Override public List<Match> findScheduledKickoffBetweenNotNotified(java.time.LocalDateTime from, java.time.LocalDateTime to) { return List.of(); }
        @Override public List<Match> findNewlyPredictable() { return List.of(); }
        @Override public List<Match> all() { return new ArrayList<>(byId.values()); }
    }

    private static class InMemoryTeamRepository implements TeamRepository {
        final Map<String, Team> byId = new HashMap<>();
        final Map<Integer, Team> byExternalId = new HashMap<>();

        @Override
        public Team save(Team team) {
            byId.put(team.id(), team);
            byExternalId.put(team.externalId(), team);
            return team;
        }

        @Override public Team find(String id) { return byId.get(id); }
        @Override public Optional<Team> findBy(String id) { return Optional.ofNullable(byId.get(id)); }

        @Override
        public Optional<Team> findByExternalId(Integer externalId) {
            return Optional.ofNullable(byExternalId.get(externalId));
        }

        @Override public Optional<Team> findByCode(String code) { return Optional.empty(); }
        @Override public List<Team> findByGroup(String groupKey) { return List.of(); }
        @Override public List<Team> all() { return new ArrayList<>(byId.values()); }
    }
}
