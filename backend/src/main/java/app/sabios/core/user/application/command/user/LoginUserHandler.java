package app.sabios.core.user.application.command.user;

import app.sabios.core.security.domain.model.LoginAttempt;
import app.sabios.core.security.domain.model.LoginAttemptRepository;
import app.sabios.core.user.domain.command.LoginUser;
import app.sabios.core.user.domain.exception.AccountTemporarilyLockedException;
import app.sabios.core.user.domain.exception.EmailNotVerifiedException;
import app.sabios.core.user.domain.exception.GoogleAccountHasNoPasswordException;
import app.sabios.core.user.domain.exception.InvalidCredentialsException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Handles {@link LoginUser}.
 *
 * <p>Pipeline:</p>
 * <ol>
 *   <li>Check the per-email failed-attempt count over the rolling window.
 *       Above the threshold → throw {@link AccountTemporarilyLockedException}
 *       <em>without</em> revealing whether the email exists.</li>
 *   <li>Load by email, verify the password.</li>
 *   <li>Record the attempt (success or failure) so future checks see it.</li>
 * </ol>
 *
 * <p>Failures are reported as {@link InvalidCredentialsException} regardless
 * of whether the email exists or the password was wrong, so the response
 * does not leak account presence.</p>
 *
 * <p>The IP attached to the audit row comes from the calling controller via
 * the {@code LoginAttemptContext} thread-local — see
 * {@code AuthController#login}.</p>
 */
@Component
public class LoginUserHandler implements CommandHandler<LoginUser> {

    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptRepository attemptRepository;
    private final int maxFailedPerEmail;
    private final int windowMinutes;

    public LoginUserHandler(
        UserRepository repository,
        PasswordEncoder passwordEncoder,
        LoginAttemptRepository attemptRepository,
        @Value("${app.security.lockout.max-failed-per-email:5}") int maxFailedPerEmail,
        @Value("${app.security.lockout.window-minutes:15}") int windowMinutes
    ) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.attemptRepository = attemptRepository;
        this.maxFailedPerEmail = maxFailedPerEmail;
        this.windowMinutes = windowMinutes;
    }

    @Override
    public Object handle(LoginUser command) {
        String emailHash = LoginAttempt.hashEmail(command.email());
        String ip = LoginAttemptContext.currentIp();
        LocalDateTime windowStart = LocalDateTime.now().minusMinutes(windowMinutes);

        long failedForEmail = attemptRepository.countRecentFailedByEmail(emailHash, windowStart);
        if (failedForEmail >= maxFailedPerEmail) {
            // Generic lock — don't disclose whether the email exists.
            throw new AccountTemporarilyLockedException();
        }

        User user = repository.findByEmail(command.email()).orElse(null);
        boolean ok = user != null && user.verifyPassword(command.password(), passwordEncoder);

        attemptRepository.save(new LoginAttempt(
            UUID.randomUUID().toString(),
            emailHash,
            ip,
            ok,
            LocalDateTime.now()
        ));

        if (!ok) {
            // If the user exists and was created via Google with no password,
            // return a specific error so the frontend can guide them to use
            // the Google login button instead.
            if (user != null && user.isGoogleOnlyAccount()) {
                throw new GoogleAccountHasNoPasswordException();
            }
            throw new InvalidCredentialsException();
        }
        // Block login (after credentials are confirmed correct, so we don't
        // leak email existence) when the account hasn't verified its email.
        // The FE catches EMAIL_NOT_VERIFIED and surfaces a resend-link flow.
        if (!user.emailVerified()) {
            throw new EmailNotVerifiedException();
        }
        return user;
    }
}
