package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.UpdateNotificationPreferences;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class UpdateNotificationPreferencesHandler implements CommandHandler<UpdateNotificationPreferences> {

    private final UserRepository userRepository;

    public UpdateNotificationPreferencesHandler(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public Object handle(UpdateNotificationPreferences command) {
        User user = userRepository.find(command.userId());
        user.setEmailPreferences(command.email());
        user.setPushPreferences(command.push());
        userRepository.save(user);
        return user.id();
    }
}
