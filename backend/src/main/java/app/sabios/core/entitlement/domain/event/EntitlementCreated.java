package app.sabios.core.entitlement.domain.event;

import app.sabios.core.entitlement.domain.command.CreateEntitlement;
import app.sabios.shared.ddd.DomainEvent;

public class EntitlementCreated extends DomainEvent<CreateEntitlement> {

    public EntitlementCreated() {
        super();
    }

    public EntitlementCreated(CreateEntitlement command) {
        super(command);
    }
}
