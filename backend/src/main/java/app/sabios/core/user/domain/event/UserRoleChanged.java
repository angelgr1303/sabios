package app.sabios.core.user.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

import java.util.List;

/**
 * Emitted whenever the {@code roles} list of a {@code User} changes — typically
 * when an admin grants or revokes {@code ROLE_ADMIN}.
 *
 * <p>The post-change role list is carried so listeners (e.g. audit log,
 * security alerts) can react without re-loading the aggregate.</p>
 */
public class UserRoleChanged extends DomainEvent<UserRoleChanged.Cmd> {

    public UserRoleChanged() {
        super();
    }

    public UserRoleChanged(String userId, List<String> newRoles) {
        super(new Cmd(userId, List.copyOf(newRoles)));
    }

    public String userId() {
        return command() != null ? command().userId() : null;
    }

    public List<String> newRoles() {
        return command() != null ? command().newRoles() : List.of();
    }

    /**
     * Synthetic command — this event fires from {@code User.grantAdmin()} /
     * {@code User.revokeAdmin()}, which are mutator methods (no originating
     * external command). The wrapper exists so listeners can resolve
     * {@code event.userId()} consistently with the other domain events.
     */
    public record Cmd(String userId, List<String> newRoles) implements Command {}
}
