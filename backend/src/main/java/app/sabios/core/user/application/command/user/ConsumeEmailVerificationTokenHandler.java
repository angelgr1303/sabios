package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.ConsumeEmailVerificationToken;
import app.sabios.core.user.domain.exception.InvalidVerificationTokenException;
import app.sabios.core.user.domain.model.EmailVerificationToken;
import app.sabios.core.user.domain.model.EmailVerificationTokenRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Handles {@link ConsumeEmailVerificationToken}.
 *
 * <p>On valid token: marks both the token consumed and the user's email
 * verified. The aggregate fires {@code UserEmailVerified} which the welcome
 * email listener picks up.</p>
 */
@Component
public class ConsumeEmailVerificationTokenHandler implements CommandHandler<ConsumeEmailVerificationToken> {

    private final EmailVerificationTokenRepository tokenRepository;
    private final UserRepository userRepository;

    public ConsumeEmailVerificationTokenHandler(
        EmailVerificationTokenRepository tokenRepository,
        UserRepository userRepository
    ) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
    }

    @Override
    public Object handle(ConsumeEmailVerificationToken command) {
        EmailVerificationToken token = tokenRepository.findByToken(command.token())
            .orElseThrow(InvalidVerificationTokenException::new);

        LocalDateTime now = LocalDateTime.now();
        if (!token.isUsable(now)) {
            throw new InvalidVerificationTokenException();
        }

        User user = userRepository.findBy(token.userId())
            .orElseThrow(InvalidVerificationTokenException::new);

        token.consume(now);
        tokenRepository.save(token);

        user.markEmailVerified();
        userRepository.save(user);

        return user.id();
    }
}
