package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.RequestPasswordReset;
import app.sabios.core.user.domain.model.PasswordResetToken;
import app.sabios.core.user.domain.model.PasswordResetTokenRepository;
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
 * Handles {@link RequestPasswordReset}.
 *
 * <p>Looks up the user by email; if found, issues a 1-hour token and emails
 * the magic link. Either way, returns silently — the controller emits a
 * generic success message so attackers can't enumerate registered emails.</p>
 */
@Component
public class RequestPasswordResetHandler implements CommandHandler<RequestPasswordReset> {

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final EmailService emailService;

    public RequestPasswordResetHandler(
        UserRepository userRepository,
        PasswordResetTokenRepository tokenRepository,
        EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.emailService = emailService;
    }

    @Override
    public Object handle(RequestPasswordReset command) {
        User user = userRepository.findByEmail(command.email()).orElse(null);
        if (user == null) {
            return null;
        }

        String token = UUID.randomUUID().toString().replace("-", "");
        LocalDateTime expiresAt = LocalDateTime.now().plusHours(1);
        PasswordResetToken prt = new PasswordResetToken(
            UUID.randomUUID().toString(),
            user.id(),
            token,
            expiresAt
        );
        tokenRepository.save(prt);

        String resetUrl = emailService.baseUrl()
            + "/auth/reset-password?token="
            + URLEncoder.encode(token, StandardCharsets.UTF_8);

        emailService.send(
            user.email(),
            "Restablece tu contraseña · Sabios",
            "password_reset",
            Map.of(
                "displayName", user.displayName() == null ? "sabio" : user.displayName(),
                "resetUrl", resetUrl
            )
        );
        return null;
    }
}
