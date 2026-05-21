package app.sabios.core.security.domain.model;

import java.util.Optional;

public interface RefreshTokenRepository {

    RefreshToken save(RefreshToken token);

    Optional<RefreshToken> findByHash(String tokenHash);

    /** Revoke every active refresh token for {@code userId}. Returns rows touched. */
    int revokeAllForUser(String userId);
}
