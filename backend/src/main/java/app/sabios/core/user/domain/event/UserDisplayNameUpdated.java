package app.sabios.core.user.domain.event;

import app.sabios.core.user.domain.command.UpdateDisplayName;
import app.sabios.shared.ddd.DomainEvent;

public class UserDisplayNameUpdated extends DomainEvent<UpdateDisplayName> {

    public UserDisplayNameUpdated() {
        super();
    }

    public UserDisplayNameUpdated(UpdateDisplayName command) {
        super(command);
    }
}
