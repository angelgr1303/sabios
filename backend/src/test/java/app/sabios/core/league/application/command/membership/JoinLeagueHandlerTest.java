package app.sabios.core.league.application.command.membership;

import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.command.JoinLeague;
import app.sabios.core.league.domain.exception.AlreadyMemberException;
import app.sabios.core.league.domain.exception.InviteCodeNotFoundException;
import app.sabios.core.league.domain.exception.LeagueFullException;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JoinLeagueHandlerTest {

    @Mock LeagueRepository leagueRepository;
    @Mock MembershipRepository membershipRepository;

    private League newLeague() {
        return new League(
            new CreateLeague("league-1", "Los Sabios", "user-owner", null, null),
            "ABC123",
            8
        );
    }

    @Test
    void success_creates_membership() {
        var handler = new JoinLeagueHandler(leagueRepository, membershipRepository,
            org.mockito.Mockito.mock(app.sabios.core.league.application.LeagueSeasonState.class));
        var league = newLeague();
        when(leagueRepository.findByInviteCode("ABC123")).thenReturn(Optional.of(league));
        when(membershipRepository.countActiveByLeague("league-1")).thenReturn(1L);
        when(membershipRepository.findByLeagueAndUser("league-1", "user-2"))
            .thenReturn(Optional.empty());

        var command = new JoinLeague("membership-1", "ABC123", "user-2");
        handler.handle(command);

        ArgumentCaptor<Membership> captor = ArgumentCaptor.forClass(Membership.class);
        verify(membershipRepository).save(captor.capture());
        Membership saved = captor.getValue();
        assertThat(saved.id()).isEqualTo("membership-1");
        assertThat(saved.userId()).isEqualTo("user-2");
        assertThat(saved.leagueId()).isEqualTo("league-1");
        assertThat(saved.role().isMember()).isTrue();
        assertThat(saved.status().isActive()).isTrue();
    }

    @Test
    void code_not_found_throws_inviteCodeNotFound() {
        var handler = new JoinLeagueHandler(leagueRepository, membershipRepository,
            org.mockito.Mockito.mock(app.sabios.core.league.application.LeagueSeasonState.class));
        when(leagueRepository.findByInviteCode("ZZZZZZ")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> handler.handle(new JoinLeague("m1", "ZZZZZZ", "user-2")))
            .isInstanceOf(InviteCodeNotFoundException.class);
    }

    @Test
    void full_league_throws_leagueFull() {
        var handler = new JoinLeagueHandler(leagueRepository, membershipRepository,
            org.mockito.Mockito.mock(app.sabios.core.league.application.LeagueSeasonState.class));
        var league = newLeague();
        when(leagueRepository.findByInviteCode("ABC123")).thenReturn(Optional.of(league));
        when(membershipRepository.countActiveByLeague("league-1")).thenReturn(8L);

        assertThatThrownBy(() -> handler.handle(new JoinLeague("m1", "ABC123", "user-2")))
            .isInstanceOf(LeagueFullException.class);
    }

    @Test
    void already_member_throws_alreadyMember() {
        var handler = new JoinLeagueHandler(leagueRepository, membershipRepository,
            org.mockito.Mockito.mock(app.sabios.core.league.application.LeagueSeasonState.class));
        var league = newLeague();
        when(leagueRepository.findByInviteCode("ABC123")).thenReturn(Optional.of(league));
        when(membershipRepository.countActiveByLeague("league-1")).thenReturn(1L);
        var existing = new Membership(
            new JoinLeague("m-existing", "ABC123", "user-2"),
            "league-1"
        );
        when(membershipRepository.findByLeagueAndUser("league-1", "user-2"))
            .thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> handler.handle(new JoinLeague("m1", "ABC123", "user-2")))
            .isInstanceOf(AlreadyMemberException.class);
    }
}
