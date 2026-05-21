package app.sabios.core.user.domain.event;

import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.shared.ddd.DomainEvent;

public class UserRegistered extends DomainEvent<RegisterUser> {

    public UserRegistered() {
        super();
    }

    public UserRegistered(RegisterUser command) {
        super(command);
    }
}
