package app.sabios.core.security.infrastructure.schedule;

import app.sabios.core.security.domain.model.LoginAttemptRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Periodically purges login-attempt rows older than 24 hours.
 *
 * <p>Lockout is computed over a 15-minute rolling window so anything beyond
 * 24 hours is dead weight for both reporting and security purposes. Runs
 * hourly with a small initial delay so it never collides with the
 * {@code IngestionScheduler}'s first burst.</p>
 */
@Component
public class LoginAttemptCleanupScheduler {

    private static final Logger log = LoggerFactory.getLogger(LoginAttemptCleanupScheduler.class);

    private final LoginAttemptRepository repository;

    public LoginAttemptCleanupScheduler(LoginAttemptRepository repository) {
        this.repository = repository;
    }

    @Scheduled(fixedDelayString = "${app.security.lockout.cleanup-interval-ms:3600000}", initialDelay = 60_000)
    @Transactional
    public void purgeOldAttempts() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(24);
        int removed = repository.deleteOlderThan(cutoff);
        if (removed > 0) {
            log.info("[security] purged {} login_attempt rows older than {}", removed, cutoff);
        }
    }
}
