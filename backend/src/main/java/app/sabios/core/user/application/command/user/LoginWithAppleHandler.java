package app.sabios.core.user.application.command.user;

import app.sabios.core.infrastructure.security.AppleIdTokenVerifier;
import app.sabios.core.infrastructure.security.AppleIdTokenVerifier.AppleClaims;
import app.sabios.core.user.domain.command.LoginWithApple;
import app.sabios.core.user.domain.exception.AppleEmailUnavailableException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

/**
 * Handles {@link LoginWithApple}, mirror of {@link LoginWithGoogleHandler}.
 *
 * <p>Scenarios, in order:</p>
 * <ol>
 *   <li><strong>Known Apple account</strong> (by {@code sub}) — return it.
 *       Necessary because Apple only shares the email on the FIRST
 *       authorization; later tokens may carry no email at all.</li>
 *   <li><strong>Existing user by email</strong> — link the Apple id, return it.</li>
 *   <li><strong>No user + email present</strong> — create an Apple-only account
 *       (no password, email pre-verified; private-relay addresses are fine).</li>
 *   <li><strong>No user + no email</strong> — cannot create an account:
 *       {@link AppleEmailUnavailableException} tells the user to revoke access
 *       and retry (Apple then re-sends the email claim).</li>
 * </ol>
 */
@Component
public class LoginWithAppleHandler implements CommandHandler<LoginWithApple> {

    private final UserRepository repository;
    private final AppleIdTokenVerifier tokenVerifier;

    public LoginWithAppleHandler(UserRepository repository, AppleIdTokenVerifier tokenVerifier) {
        this.repository = repository;
        this.tokenVerifier = tokenVerifier;
    }

    @Override
    public Object handle(LoginWithApple command) {
        AppleClaims claims = tokenVerifier.verify(command.identityToken());

        Optional<User> byAppleId = repository.findByAppleId(claims.appleId());
        if (byAppleId.isPresent()) {
            return byAppleId.get();
        }

        String email = claims.email();
        if (email != null && !email.isBlank()) {
            Optional<User> byEmail = repository.findByEmail(email);
            if (byEmail.isPresent()) {
                User user = byEmail.get();
                user.linkApple(claims.appleId());
                repository.save(user);
                return user;
            }
            String displayName = (command.displayName() != null && !command.displayName().isBlank())
                ? command.displayName().trim()
                : email.split("@")[0];
            User user = User.fromApple(
                UUID.randomUUID().toString(),
                email,
                displayName,
                claims.appleId()
            );
            repository.save(user);
            return user;
        }

        throw new AppleEmailUnavailableException();
    }
}
