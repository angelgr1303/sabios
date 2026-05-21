package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.ResetPassword;
import app.sabios.core.user.domain.exception.InvalidResetTokenException;
import app.sabios.core.user.domain.model.PasswordPolicy;
import app.sabios.core.user.domain.model.PasswordResetToken;
import app.sabios.core.user.domain.model.PasswordResetTokenRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Handles {@link ResetPassword}.
 *
 * <p>Verifies the token is unused + unexpired, validates the new password
 * against {@link PasswordPolicy} (8+ chars, letter + digit), then re-hashes
 * onto the user aggregate and marks the token consumed.</p>
 */
@Component
public class ResetPasswordHandler implements CommandHandler<ResetPassword> {

    private final PasswordResetTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public ResetPasswordHandler(
        PasswordResetTokenRepository tokenRepository,
        UserRepository userRepository,
        PasswordEncoder passwordEncoder
    ) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public Object handle(ResetPassword command) {
        PasswordResetToken token = tokenRepository.findByToken(command.token())
            .orElseThrow(InvalidResetTokenException::new);

        LocalDateTime now = LocalDateTime.now();
        if (!token.isUsable(now)) {
            throw new InvalidResetTokenException();
        }

        User user = userRepository.findBy(token.userId())
            .orElseThrow(InvalidResetTokenException::new);

        // Enforce the same complexity policy as registration so an attacker who
        // gets hold of a reset link can't downgrade the user's security posture.
        PasswordPolicy.requireStrong(command.newPassword());

        token.consume(now);
        tokenRepository.save(token);

        user.changePassword(passwordEncoder.encode(command.newPassword()));
        userRepository.save(user);
        return user.id();
    }
}
