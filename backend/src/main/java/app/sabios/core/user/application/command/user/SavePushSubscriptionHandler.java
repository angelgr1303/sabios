package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.SavePushSubscription;
import app.sabios.core.user.domain.model.PushSubscription;
import app.sabios.core.user.domain.model.PushSubscriptionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Handles {@link SavePushSubscription}.
 *
 * <p>Idempotent on {@code (userId, endpoint)} — re-subscribing the same
 * endpoint updates the encryption keys (the browser may rotate them).</p>
 */
@Component
public class SavePushSubscriptionHandler implements CommandHandler<SavePushSubscription> {

    private final PushSubscriptionRepository repository;

    public SavePushSubscriptionHandler(PushSubscriptionRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(SavePushSubscription command) {
        if (command.endpoint() == null || command.endpoint().isBlank()) {
            return null;
        }
        return repository.findByUserAndEndpoint(command.userId(), command.endpoint())
            .map(existing -> {
                existing.updateKeys(command.p256dh(), command.auth());
                repository.save(existing);
                return existing.id();
            })
            .orElseGet(() -> {
                PushSubscription sub = new PushSubscription(
                    UUID.randomUUID().toString(),
                    command.userId(),
                    command.endpoint(),
                    command.p256dh(),
                    command.auth()
                );
                repository.save(sub);
                return sub.id();
            });
    }
}
