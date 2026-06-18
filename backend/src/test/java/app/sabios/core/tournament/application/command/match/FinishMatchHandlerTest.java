package app.sabios.core.tournament.application.command.match;

import app.sabios.core.tournament.domain.command.match.FinishMatch;
import app.sabios.core.tournament.domain.command.match.ScheduleMatch;
import app.sabios.core.tournament.domain.event.match.MatchFinished;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.match.MatchStage;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import app.sabios.shared.ddd.DomainEvent;
import app.sabios.shared.ddd.DomainEventPublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.lang.reflect.Field;
import java.time.LocalDateTime;
import java.util.Deque;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Verifies that {@link FinishMatchHandler} drives the aggregate through
 * {@link Match#finish(FinishMatch)} so a {@link MatchFinished} event is
 * emitted and the knockout winner is set.
 */
@ExtendWith(MockitoExtension.class)
class FinishMatchHandlerTest {

    @Mock
    MatchRepository repository;

    @BeforeEach
    void setUp() {
        DomainEventPublisher.bind();
    }

    @Test
    void finishes_knockout_match_and_emits_event_with_winner() {
        String matchId = UUID.randomUUID().toString();
        String homeId = UUID.randomUUID().toString();
        String awayId = UUID.randomUUID().toString();

        Match match = new Match(new ScheduleMatch(
            matchId, 9001, "QF1", MatchStage.QUARTER, homeId, awayId,
            LocalDateTime.now().plusHours(1)
        ));
        when(repository.find(matchId)).thenReturn(match);

        FinishMatchHandler handler = new FinishMatchHandler(repository);
        handler.handle(new FinishMatch(matchId, 3, 1, homeId, Match.DURATION_REGULAR));

        ArgumentCaptor<Match> captor = ArgumentCaptor.forClass(Match.class);
        verify(repository).save(captor.capture());
        Match saved = captor.getValue();

        assertThat(saved.status().isFinished()).isTrue();
        assertThat(saved.homeGoals()).isEqualTo(3);
        assertThat(saved.awayGoals()).isEqualTo(1);
        assertThat(saved.winnerTeamId()).isEqualTo(homeId);

        Deque<DomainEvent<?>> queue = readQueue();
        boolean hasFinished = queue.stream().anyMatch(e -> e instanceof MatchFinished);
        assertThat(hasFinished).isTrue();
    }

    @SuppressWarnings("unchecked")
    private static Deque<DomainEvent<?>> readQueue() {
        try {
            Field f = DomainEventPublisher.class.getDeclaredField("QUEUE");
            f.setAccessible(true);
            ThreadLocal<Deque<DomainEvent<?>>> threadLocal = (ThreadLocal<Deque<DomainEvent<?>>>) f.get(null);
            return threadLocal.get();
        } catch (ReflectiveOperationException e) {
            throw new RuntimeException(e);
        }
    }

    /**
     * Convenience: assert the helper for {@link MatchStatus#finished()} is
     * exposed via the aggregate (kept here so an IDE refactor that breaks the
     * accessor fails the test immediately).
     */
    @Test
    void match_status_helpers_are_exposed() {
        assertThat(MatchStatus.finished().isFinished()).isTrue();
    }
}
