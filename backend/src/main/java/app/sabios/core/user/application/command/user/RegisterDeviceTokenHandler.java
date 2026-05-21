package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.RegisterDeviceToken;
import app.sabios.core.user.domain.model.DevicePlatform;
import app.sabios.core.user.domain.model.DeviceToken;
import app.sabios.core.user.domain.model.DeviceTokenRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Handles {@link RegisterDeviceToken}.
 *
 * <p>Idempotent on {@code (userId, token)} — re-registering the same token
 * just refreshes {@code lastSeenAt} so we never spam the DB with duplicates.</p>
 */
@Component
public class RegisterDeviceTokenHandler implements CommandHandler<RegisterDeviceToken> {

    private final DeviceTokenRepository repository;

    public RegisterDeviceTokenHandler(DeviceTokenRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(RegisterDeviceToken command) {
        if (command.token() == null || command.token().isBlank()) {
            return null;
        }
        return repository.findByUserAndToken(command.userId(), command.token())
            .map(existing -> {
                existing.seenNow();
                repository.save(existing);
                return existing.id();
            })
            .orElseGet(() -> {
                DeviceToken dt = new DeviceToken(
                    UUID.randomUUID().toString(),
                    command.userId(),
                    command.token(),
                    DevicePlatform.of(command.platform())
                );
                repository.save(dt);
                return dt.id();
            });
    }
}
