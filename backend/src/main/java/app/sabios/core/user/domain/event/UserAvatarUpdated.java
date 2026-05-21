package app.sabios.core.user.domain.event;

import app.sabios.core.user.domain.command.UpdateAvatar;
import app.sabios.shared.ddd.DomainEvent;

public class UserAvatarUpdated extends DomainEvent<UpdateAvatar> {

    public UserAvatarUpdated() {
        super();
    }

    public UserAvatarUpdated(UpdateAvatar command) {
        super(command);
    }
}
