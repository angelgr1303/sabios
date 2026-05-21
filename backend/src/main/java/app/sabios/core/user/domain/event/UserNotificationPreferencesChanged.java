package app.sabios.core.user.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Fired when a user toggles their email or push notification preferences.
 *
 * <p>Carries the post-change values so listeners can react (e.g. push registry
 * cleanup when push is turned off).</p>
 */
public class UserNotificationPreferencesChanged extends DomainEvent<UserNotificationPreferencesChanged.Cmd> {

    public UserNotificationPreferencesChanged() {
        super();
    }

    public UserNotificationPreferencesChanged(String userId, boolean emailEnabled, boolean pushEnabled) {
        super(new Cmd(userId, emailEnabled, pushEnabled));
    }

    public String userId() {
        return command() != null ? command().userId() : null;
    }

    public boolean emailEnabled() {
        return command() != null && command().emailEnabled();
    }

    public boolean pushEnabled() {
        return command() != null && command().pushEnabled();
    }

    public record Cmd(String userId, boolean emailEnabled, boolean pushEnabled) implements Command {}
}
