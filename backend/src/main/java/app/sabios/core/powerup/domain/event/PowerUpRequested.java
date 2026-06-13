package app.sabios.core.powerup.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published by {@link app.sabios.core.powerup.domain.model.PowerUpUsage} on
 * creation. The AFTER_COMMIT listener picks it up to debit coins and apply the
 * effect (prediction mutation for sabotage/repick; nothing for shield).
 *
 * <p>Carries only the usage id; the listener reloads the aggregate so it always
 * sees the committed state.</p>
 */
public class PowerUpRequested extends DomainEvent<Command> {

    private final String usageId;

    public PowerUpRequested() {
        super();
        this.usageId = null;
    }

    public PowerUpRequested(String usageId) {
        super();
        this.usageId = usageId;
    }

    public String usageId() { return usageId; }
}
