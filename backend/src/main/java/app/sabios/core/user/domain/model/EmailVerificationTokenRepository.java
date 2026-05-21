package app.sabios.core.user.domain.model;

import java.util.Optional;

public interface EmailVerificationTokenRepository {

    EmailVerificationToken save(EmailVerificationToken token);

    Optional<EmailVerificationToken> findByToken(String token);

    Optional<EmailVerificationToken> findLatestForUser(String userId);
}
