package app.sabios.core.admin.application.command;

import app.sabios.core.admin.domain.command.GrantAdminRole;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Promotes a user to {@code ROLE_ADMIN}. Idempotent — the aggregate guards
 * against duplicate role entries and only emits {@code UserRoleChanged} on
 * the actual flip.
 */
@Component
public class GrantAdminRoleHandler implements CommandHandler<GrantAdminRole> {

    private final UserRepository userRepository;

    public GrantAdminRoleHandler(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public Object handle(GrantAdminRole command) {
        User user = userRepository.find(command.userId());
        user.grantAdmin();
        userRepository.save(user);
        return user.id();
    }
}
