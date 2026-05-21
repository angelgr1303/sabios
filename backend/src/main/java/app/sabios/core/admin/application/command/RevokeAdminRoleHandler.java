package app.sabios.core.admin.application.command;

import app.sabios.core.admin.domain.command.RevokeAdminRole;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Revokes {@code ROLE_ADMIN} from a user. Idempotent.
 */
@Component
public class RevokeAdminRoleHandler implements CommandHandler<RevokeAdminRole> {

    private final UserRepository userRepository;

    public RevokeAdminRoleHandler(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public Object handle(RevokeAdminRole command) {
        User user = userRepository.find(command.userId());
        user.revokeAdmin();
        userRepository.save(user);
        return user.id();
    }
}
