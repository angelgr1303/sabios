package app.sabios.core.user.application.command.user;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.user.domain.command.UpdateAvatar;
import app.sabios.core.user.domain.exception.AvatarRequiresPaidTierException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Updates the avatar URL on the {@code User} aggregate. Gates the mutation
 * behind a paid-tier eligibility check: the user must own at least one
 * league with {@code tier.isPaid()} (PRO or PLATINUM). Otherwise raises
 * {@link AvatarRequiresPaidTierException}.
 */
@Component
public class UpdateAvatarHandler implements CommandHandler<UpdateAvatar> {

    private final UserRepository userRepository;
    private final LeagueRepository leagueRepository;

    public UpdateAvatarHandler(UserRepository userRepository, LeagueRepository leagueRepository) {
        this.userRepository = userRepository;
        this.leagueRepository = leagueRepository;
    }

    @Override
    public Object handle(UpdateAvatar command) {
        User user = userRepository.find(command.userId());
        enforcePaidTier(command.userId());
        user.updateAvatar(command);
        userRepository.save(user);
        return null;
    }

    private void enforcePaidTier(String userId) {
        List<League> owned = leagueRepository.findByOwner(userId);
        boolean hasPaid = owned.stream().anyMatch(l -> l.tier().isPaid());
        if (!hasPaid) {
            throw new AvatarRequiresPaidTierException(userId);
        }
    }
}
