package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.exception.EmailAlreadyRegisteredException;
import app.sabios.core.user.domain.model.PasswordPolicy;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Handles {@link RegisterUser}.
 *
 * <ul>
 *   <li>Enforces password complexity via {@link PasswordPolicy} (8+ chars,
 *       at least one letter and one digit).</li>
 *   <li>Rejects duplicate emails with {@link EmailAlreadyRegisteredException}.</li>
 *   <li>Hashes the password before constructing the aggregate so the raw value
 *       never lives inside {@code User}.</li>
 *   <li>Returns the newly-created user id (as String).</li>
 * </ul>
 */
@Component
public class RegisterUserHandler implements CommandHandler<RegisterUser> {

    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;

    public RegisterUserHandler(UserRepository repository, PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public Object handle(RegisterUser command) {
        PasswordPolicy.requireStrong(command.password());

        String email = User.normalizeEmail(command.email());
        if (repository.existsByEmail(email)) {
            throw new EmailAlreadyRegisteredException(email);
        }
        String hashed = passwordEncoder.encode(command.password());
        User user = new User(command, hashed);
        repository.save(user);
        return user.id();
    }
}
