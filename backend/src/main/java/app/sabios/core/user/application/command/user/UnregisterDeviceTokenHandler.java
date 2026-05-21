package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.UnregisterDeviceToken;
import app.sabios.core.user.domain.model.DeviceTokenRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class UnregisterDeviceTokenHandler implements CommandHandler<UnregisterDeviceToken> {

    private final DeviceTokenRepository repository;

    public UnregisterDeviceTokenHandler(DeviceTokenRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(UnregisterDeviceToken command) {
        repository.deleteByUserAndToken(command.userId(), command.token());
        return null;
    }
}
