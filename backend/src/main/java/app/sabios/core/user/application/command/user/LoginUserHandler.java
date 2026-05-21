package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.LoginUser;
import app.sabios.core.user.domain.exception.InvalidCredentialsException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Handles {@link LoginUser}.
 *
 * Loads the user by email, verifies the password, and returns the {@link User}
 * aggregate. The {@code AuthController} then uses it to mint JWTs. Failures are
 * reported through {@link InvalidCredentialsException} regardless of whether the
 * email exists, so the response does not leak account presence.
 */
@Component
public class LoginUserHandler implements CommandHandler<LoginUser> {

    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;

    public LoginUserHandler(UserRepository repository, PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public Object handle(LoginUser command) {
        User user = repository.findByEmail(command.email())
            .orElseThrow(InvalidCredentialsException::new);
        if (!user.verifyPassword(command.password(), passwordEncoder)) {
            throw new InvalidCredentialsException();
        }
        return user;
    }
}
