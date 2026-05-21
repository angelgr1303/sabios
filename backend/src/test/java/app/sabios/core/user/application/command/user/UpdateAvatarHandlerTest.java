package app.sabios.core.user.application.command.user;

import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.command.UpgradeLeagueToPro;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.command.UpdateAvatar;
import app.sabios.core.user.domain.exception.AvatarRequiresPaidTierException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UpdateAvatarHandlerTest {

    @Mock UserRepository userRepository;
    @Mock LeagueRepository leagueRepository;
    @InjectMocks UpdateAvatarHandler handler;

    @Test
    void updates_avatar_when_user_owns_at_least_one_pro_league() {
        String userId = "user-1";
        User user = aUser(userId);
        League pro = aProLeague("league-pro", userId);

        when(userRepository.find(userId)).thenReturn(user);
        when(leagueRepository.findByOwner(userId)).thenReturn(List.of(pro));

        handler.handle(new UpdateAvatar(userId, "/uploads/avatars/user-1.jpg"));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertThat(captor.getValue().avatarUrl()).isEqualTo("/uploads/avatars/user-1.jpg");
    }

    @Test
    void throws_when_user_only_has_free_leagues() {
        String userId = "user-2";
        User user = aUser(userId);
        League free = aFreeLeague("league-free", userId);

        when(userRepository.find(userId)).thenReturn(user);
        when(leagueRepository.findByOwner(userId)).thenReturn(List.of(free));

        assertThatThrownBy(() -> handler.handle(new UpdateAvatar(userId, "/uploads/avatars/user-2.jpg")))
            .isInstanceOf(AvatarRequiresPaidTierException.class);
    }

    @Test
    void throws_when_user_has_no_leagues() {
        String userId = "user-3";
        User user = aUser(userId);

        when(userRepository.find(userId)).thenReturn(user);
        when(leagueRepository.findByOwner(userId)).thenReturn(List.of());

        assertThatThrownBy(() -> handler.handle(new UpdateAvatar(userId, "/uploads/avatars/user-3.jpg")))
            .isInstanceOf(AvatarRequiresPaidTierException.class);
    }

    private User aUser(String userId) {
        return new User(
            new RegisterUser(userId, userId + "@example.com", "password-1234", "Display"),
            "$2a$10$abcdefghijklmnopqrstuv"
        );
    }

    private League aFreeLeague(String leagueId, String ownerUserId) {
        return new League(
            new CreateLeague(leagueId, "Free League", ownerUserId, null, null),
            "ABCDEF",
            8
        );
    }

    private League aProLeague(String leagueId, String ownerUserId) {
        League l = aFreeLeague(leagueId, ownerUserId);
        l.upgradeToPro(new UpgradeLeagueToPro(leagueId), 50);
        return l;
    }
}
