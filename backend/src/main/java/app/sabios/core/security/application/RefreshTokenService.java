package app.sabios.core.security.application;

import app.sabios.core.security.domain.model.RefreshToken;
import app.sabios.core.security.domain.model.RefreshTokenRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

/**
 * Application service wrapping the {@link RefreshTokenRepository} with the
 * transaction boundary the {@code AuthController} needs. Controllers don't
 * have their own transactions (commands go through the {@code CommandBus}
 * with {@code REQUIRES_NEW}); persistence done directly from the controller
 * therefore needs a service-layer boundary.
 */
@Service
public class RefreshTokenService {

    private final RefreshTokenRepository repository;

    public RefreshTokenService(RefreshTokenRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void issue(String userId, String rawToken, LocalDateTime now, long ttlDays) {
        repository.save(new RefreshToken(
            UUID.randomUUID().toString(),
            userId,
            RefreshToken.hash(rawToken),
            now,
            now.plusDays(ttlDays)
        ));
    }

    @Transactional(propagation = Propagation.SUPPORTS, readOnly = true)
    public Optional<RefreshToken> findByRawToken(String rawToken) {
        return repository.findByHash(RefreshToken.hash(rawToken));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void rotate(RefreshToken stored) {
        // Re-load inside this REQUIRES_NEW transaction so the entity is managed.
        // The token handed in was read by findByRawToken under SUPPORTS (no tx),
        // so it arrives detached — and the generic save() would then persist()
        // it, an INSERT of an already-existing id → duplicate-PK 500 on every
        // rotation. Reloading here makes save() take its flush/UPDATE path.
        repository.findByHash(stored.tokenHash()).ifPresent(managed -> {
            managed.revoke(LocalDateTime.now());
            repository.save(managed);
        });
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int revokeAllForUser(String userId) {
        return repository.revokeAllForUser(userId);
    }
}
