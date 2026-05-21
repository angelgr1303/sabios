package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.IssueEmailVerificationToken;
import app.sabios.core.user.domain.model.EmailVerificationToken;
import app.sabios.core.user.domain.model.EmailVerificationTokenRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.infrastructure.email.EmailService;
import org.springframework.stereotype.Component;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * Handles {@link IssueEmailVerificationToken}.
 *
 * <p>Inserts a fresh 24-hour token, then dispatches the magic-link email
 * through {@link EmailService}. Returns the token id so callers can log it.</p>
 */
@Component
public class IssueEmailVerificationTokenHandler implements CommandHandler<IssueEmailVerificationToken> {

    private final UserRepository userRepository;
    private final EmailVerificationTokenRepository tokenRepository;
    private final EmailService emailService;

    public IssueEmailVerificationTokenHandler(
        UserRepository userRepository,
        EmailVerificationTokenRepository tokenRepository,
        EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.emailService = emailService;
    }

    @Override
    public Object handle(IssueEmailVerificationToken command) {
        User user = userRepository.findBy(command.userId()).orElse(null);
        if (user == null) {
            // Caller (a listener) should silently swallow — we never throw
            // when the upstream user disappears between commit and listener.
            return null;
        }
        if (user.emailVerified()) {
            // Idempotent: nothing to do.
            return null;
        }

        String token = UUID.randomUUID().toString().replace("-", "");
        LocalDateTime expiresAt = LocalDateTime.now().plusHours(24);
        EmailVerificationToken evt = new EmailVerificationToken(
            UUID.randomUUID().toString(),
            user.id(),
            token,
            expiresAt
        );
        tokenRepository.save(evt);

        String verifyUrl = emailService.baseUrl()
            + "/auth/verify-email?token="
            + URLEncoder.encode(token, StandardCharsets.UTF_8);

        emailService.send(
            user.email(),
            "Verifica tu correo · Sabios",
            "verify_email",
            Map.of(
                "displayName", user.displayName() == null ? "sabio" : user.displayName(),
                "verifyUrl", verifyUrl
            )
        );

        return evt.id();
    }
}
