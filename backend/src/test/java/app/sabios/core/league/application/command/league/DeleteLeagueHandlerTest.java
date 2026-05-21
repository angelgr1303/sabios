package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.command.DeleteLeague;
import app.sabios.core.league.domain.exception.NotLeagueOwnerException;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DeleteLeagueHandlerTest {

    @Mock LeagueRepository leagueRepository;
    @InjectMocks DeleteLeagueHandler handler;

    @Test
    void deletes_league_when_requester_is_owner() {
        String leagueId = "550e8400-e29b-41d4-a716-446655440000";
        String ownerId = "user-owner";
        League league = new League(
            new CreateLeague(leagueId, "Los Sabios", ownerId, null, null),
            "ABC123",
            8
        );
        when(leagueRepository.find(leagueId)).thenReturn(league);

        handler.handle(new DeleteLeague(leagueId, ownerId));

        verify(leagueRepository).find(leagueId);
        verify(leagueRepository).delete(league);
        verifyNoMoreInteractions(leagueRepository);
    }

    @Test
    void throws_when_requester_is_not_owner() {
        String leagueId = "550e8400-e29b-41d4-a716-446655440001";
        String ownerId = "user-owner";
        String otherId = "user-other";
        League league = new League(
            new CreateLeague(leagueId, "Los Sabios", ownerId, null, null),
            "ABC124",
            8
        );
        when(leagueRepository.find(leagueId)).thenReturn(league);

        assertThatThrownBy(() -> handler.handle(new DeleteLeague(leagueId, otherId)))
            .isInstanceOf(NotLeagueOwnerException.class);
    }
}
