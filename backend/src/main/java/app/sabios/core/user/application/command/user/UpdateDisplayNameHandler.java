package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.UpdateDisplayName;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Handles {@link UpdateDisplayName} — load → mutate → save.
 */
@Component
public class UpdateDisplayNameHandler implements CommandHandler<UpdateDisplayName> {

    private final UserRepository repository;

    public UpdateDisplayNameHandler(UserRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(UpdateDisplayName command) {
        User user = repository.find(command.id());
        user.updateDisplayName(command);
        repository.save(user);
        return null;
    }
}
