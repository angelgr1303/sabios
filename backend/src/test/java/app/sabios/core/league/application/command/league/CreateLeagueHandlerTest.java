package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.league.infrastructure.config.TierConfig;
import app.sabios.core.league.infrastructure.service.InviteCodeGenerator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CreateLeagueHandlerTest {

    @Mock LeagueRepository leagueRepository;
    @Mock MembershipRepository membershipRepository;
    @Mock InviteCodeGenerator inviteCodeGenerator;

    @Test
    void creates_league_with_free_tier_and_owner_seat() {
        var tierConfig = new TierConfig(5, 2, 30, 5, 10, -1, -1, 15);
        var handler = new CreateLeagueHandler(
            leagueRepository, membershipRepository, inviteCodeGenerator, tierConfig,
            org.mockito.Mockito.mock(app.sabios.core.league.application.LeagueSeasonState.class)
        );

        when(inviteCodeGenerator.next()).thenReturn("ABC123");

        var command = new CreateLeague(
            "550e8400-e29b-41d4-a716-446655440000",
            "Los Sabios",
            "user-1",
            ":crown:",
            "#1f9d55"
        );

        handler.handle(command);

        ArgumentCaptor<League> leagueCaptor = ArgumentCaptor.forClass(League.class);
        verify(leagueRepository).save(leagueCaptor.capture());
        League saved = leagueCaptor.getValue();
        assertThat(saved.id()).isEqualTo(command.id());
        assertThat(saved.name()).isEqualTo("Los Sabios");
        assertThat(saved.ownerUserId()).isEqualTo("user-1");
        assertThat(saved.inviteCode()).isEqualTo("ABC123");
        assertThat(saved.tier().isFree()).isTrue();
        assertThat(saved.maxMembers()).isEqualTo(5);
        assertThat(saved.crestEmoji()).isEqualTo(":crown:");
        assertThat(saved.bannerColor()).isEqualTo("#1f9d55");

        ArgumentCaptor<Membership> membershipCaptor = ArgumentCaptor.forClass(Membership.class);
        verify(membershipRepository).save(membershipCaptor.capture());
        Membership ownerSeat = membershipCaptor.getValue();
        assertThat(ownerSeat.leagueId()).isEqualTo(command.id());
        assertThat(ownerSeat.userId()).isEqualTo("user-1");
        assertThat(ownerSeat.role().isOwner()).isTrue();
        assertThat(ownerSeat.status().isActive()).isTrue();
    }
}
