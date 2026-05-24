package app.sabios.core.user.application.command.user;

import app.sabios.core.infrastructure.security.GoogleIdTokenVerifier;
import app.sabios.core.infrastructure.security.GoogleIdTokenVerifier.GoogleClaims;
import app.sabios.core.user.domain.command.LoginWithGoogle;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

/**
 * Handles {@link LoginWithGoogle}.
 *
 * <p>Three scenarios:</p>
 * <ol>
 *   <li><strong>Existing user (by email)</strong> — link Google account if not
 *       already linked, then return the user.</li>
 *   <li><strong>No user</strong> — create a new Google-only account (no
 *       password, email pre-verified).</li>
 * </ol>
 *
 * <p>The id_token is validated server-side via {@link GoogleIdTokenVerifier}.
 * The raw token is never stored.</p>
 */
@Component
public class LoginWithGoogleHandler implements CommandHandler<LoginWithGoogle> {

    private final UserRepository repository;
    private final GoogleIdTokenVerifier tokenVerifier;

    public LoginWithGoogleHandler(
        UserRepository repository,
        GoogleIdTokenVerifier tokenVerifier
    ) {
        this.repository = repository;
        this.tokenVerifier = tokenVerifier;
    }

    @Override
    public Object handle(LoginWithGoogle command) {
        GoogleClaims claims = tokenVerifier.verify(command.idToken());

        Optional<User> existing = repository.findByEmail(claims.email());

        if (existing.isPresent()) {
            User user = existing.get();
            // Link Google account if not yet linked
            if (user.googleId() == null || user.googleId().isBlank()) {
                user.linkGoogle(claims.googleId());
                repository.save(user);
            }
            return user;
        }

        // Create a new user from Google claims
        String displayName = claims.name().isBlank()
            ? claims.email().split("@")[0]
            : claims.name();

        User user = User.fromGoogle(
            UUID.randomUUID().toString(),
            claims.email(),
            displayName,
            claims.picture(),
            claims.googleId()
        );
        repository.save(user);
        return user;
    }
}
