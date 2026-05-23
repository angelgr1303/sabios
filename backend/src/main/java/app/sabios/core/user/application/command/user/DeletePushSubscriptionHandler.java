package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.DeletePushSubscription;
import app.sabios.core.user.domain.model.PushSubscriptionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Handles {@link DeletePushSubscription}. Removes the Web Push subscription
 * matching the given endpoint for the authenticated user.
 */
@Component
public class DeletePushSubscriptionHandler implements CommandHandler<DeletePushSubscription> {

    private final PushSubscriptionRepository repository;

    public DeletePushSubscriptionHandler(PushSubscriptionRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(DeletePushSubscription command) {
        repository.deleteByUserAndEndpoint(command.userId(), command.endpoint());
        return Map.of("success", true);
    }
}
