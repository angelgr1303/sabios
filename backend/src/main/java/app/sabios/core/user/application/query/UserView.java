package app.sabios.core.user.application.query;

import app.sabios.core.user.domain.model.User;

import java.util.List;

/**
 * Read model for {@code User}.
 *
 * Used as the public-facing shape in auth responses and on {@code /api/v1/user/me}.
 * The {@code passwordHash} is deliberately omitted.
 */
public record UserView(
    String id,
    String email,
    String displayName,
    String avatarUrl,
    List<String> roles,
    boolean emailVerified,
    boolean emailNotificationsEnabled,
    boolean pushNotificationsEnabled
) {

    public static UserView of(User user) {
        return new UserView(
            user.id(),
            user.email(),
            user.displayName(),
            user.avatarUrl(),
            user.roles(),
            user.emailVerified(),
            user.emailNotificationsEnabled(),
            user.pushNotificationsEnabled()
        );
    }
}
