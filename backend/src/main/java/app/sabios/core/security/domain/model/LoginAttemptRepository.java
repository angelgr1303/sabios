package app.sabios.core.security.domain.model;

import java.time.LocalDateTime;

public interface LoginAttemptRepository {

    LoginAttempt save(LoginAttempt attempt);

    long countRecentFailedByEmail(String emailHash, LocalDateTime since);

    long countRecentFailedByIp(String ip, LocalDateTime since);

    int deleteOlderThan(LocalDateTime cutoff);
}
