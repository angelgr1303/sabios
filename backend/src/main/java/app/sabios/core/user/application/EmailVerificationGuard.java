package app.sabios.core.user.application;

import app.sabios.core.user.domain.exception.EmailNotVerifiedException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import org.springframework.stereotype.Service;

/**
 * Service-layer guard used by state-changing endpoints that require the
 * caller's email address to be verified.
 *
 * <p>Centralising this here (rather than scattering the {@code if} in every
 * controller) makes it easy to audit and trivial to extend (e.g. a future
 * "trusted device" exemption).</p>
 */
@Service
public class EmailVerificationGuard {

    private final UserRepository userRepository;

    public EmailVerificationGuard(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * Throws {@link EmailNotVerifiedException} if the user record does not
     * have {@code emailVerified == true}.
     */
    public void requireVerified(String userId) {
        User user = userRepository.find(userId);
        if (!user.emailVerified()) {
            throw new EmailNotVerifiedException();
        }
    }
}
