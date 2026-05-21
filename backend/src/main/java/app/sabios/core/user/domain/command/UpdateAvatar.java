package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to update the authenticated user's avatar URL.
 *
 * <p>Side effects (writing the actual file to disk + resizing) happen at the
 * controller / handler layer — by the time this command is dispatched, the
 * file has already been persisted under {@code ${app.upload.path}/avatars/}.
 */
public record UpdateAvatar(String id, String avatarUrl) implements Command {

    public String userId() {
        return id;
    }
}
