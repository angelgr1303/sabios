package app.sabios.core.admin.infrastructure.listener;

import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/**
 * On boot, promotes the founder account ({@code angel13almansa@gmail.com}) to
 * {@code ROLE_ADMIN} so the admin panel is reachable without manual DB tweaks.
 *
 * <p>Idempotent — if the user is already admin (or simply not registered yet)
 * the listener is a no-op. The aggregate's {@code grantAdmin()} method handles
 * the "already admin" guard and event publishing, so listeners on
 * {@code UserRoleChanged} only fire on the actual flip.</p>
 */
@Component
public class OnAppReadyPromoteFounderAdminSpringListener {

    private static final Logger log =
        LoggerFactory.getLogger(OnAppReadyPromoteFounderAdminSpringListener.class);

    private static final String FOUNDER_EMAIL = "angel13almansa@gmail.com";

    private final UserRepository userRepository;

    public OnAppReadyPromoteFounderAdminSpringListener(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @EventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void promoteFounder(ApplicationReadyEvent event) {
        Optional<User> founder = userRepository.findByEmail(FOUNDER_EMAIL);
        if (founder.isEmpty()) {
            log.info("[admin-bootstrap] founder {} not registered yet — skipping promotion.", FOUNDER_EMAIL);
            return;
        }
        User user = founder.get();
        if (user.roles().contains("ROLE_ADMIN")) {
            log.debug("[admin-bootstrap] founder {} already admin.", FOUNDER_EMAIL);
            return;
        }
        user.grantAdmin();
        userRepository.save(user);
        log.info("[admin-bootstrap] promoted founder {} to ROLE_ADMIN.", FOUNDER_EMAIL);
    }
}
