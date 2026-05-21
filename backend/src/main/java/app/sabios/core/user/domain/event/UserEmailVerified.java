package app.sabios.core.user.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when a user's email is successfully verified.
 *
 * <p>Listeners typically follow up with a welcome email + a push registration
 * prompt nudge on the next session.</p>
 */
public class UserEmailVerified extends DomainEvent<UserEmailVerified.Cmd> {

    public UserEmailVerified() {
        super();
    }

    public UserEmailVerified(String userId) {
        super(new Cmd(userId));
    }

    public String userId() {
        return command() != null ? command().userId() : null;
    }

    /**
     * Synthetic command — this event has no originating command (it fires from
     * the aggregate's {@code markEmailVerified()} method). The wrapper exists
     * so listeners can resolve {@code event.userId()} consistently.
     */
    public record Cmd(String userId) implements Command {}
}
